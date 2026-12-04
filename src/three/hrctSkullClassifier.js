import * as THREE from 'three';
import { SKULL_BONES } from '../data/canineSkullData';

export const HRCT_TMJ_PIVOT = [0, -0.563, -1.191];

const BONE_LIST = Object.keys(SKULL_BONES);
export const BONE_ID_TO_INDEX = Object.fromEntries(BONE_LIST.map((id, i) => [id, i]));
export const INDEX_TO_BONE_ID = BONE_LIST;

/**
 * Anatomically classifies a 3D point (x, y, z) on the real HRCT Canine Cranium
 */
export function classifyCraniumPoint(x, y, z) {
  const ax = Math.abs(x);

  if (z > 0.35 && y < -0.58 && ax > 0.12) {
    if (z > 2.35 && y < -0.42) return 'dentition';
    if (z <= 2.35 && y < -0.62 && ax > 0.45) return 'dentition';
  }

  if (z < -2.22) return 'occipital';
  if (z < -1.85 && ax < 0.72 && y < -0.15) return 'occipital';

  if (ax > 1.38 && z > -1.35 && z < 0.95) {
    return z < -0.65 ? 'temporal' : 'zygomatic';
  }
  if (ax > 1.05 && z >= 0.32 && z < 1.05 && y > -0.35 && y < 0.52) {
    return 'zygomatic';
  }

  if (z <= -1.10 && z >= -2.28 && (ax > 0.62 || y < 0.15)) {
    if (y < 0.78) return 'temporal';
  }

  if (z <= -0.55 && z >= -2.28 && y >= 0.48) return 'parietal';
  if (z > -0.55 && z <= 1.08 && y >= 0.56) return 'frontal';
  if (z > -0.35 && z <= 0.85 && y >= 0.25 && ax > 0.55 && ax <= 1.25) return 'frontal';

  if (z > 0.72 && z <= 1.22 && y >= 0.18 && y < 0.68 && ax > 0.52 && ax < 1.08) return 'lacrimal';
  if (z > 0.98 && z <= 2.68 && y >= 0.38 && ax < 0.48) return 'nasal';
  if (z > 2.42) return 'incisive';

  if (z > 0.15 && z <= 2.15 && ax < 0.42 && y > -0.25 && y < 0.55) {
    return y < -0.04 ? 'vomer' : 'ethmoid';
  }

  if (y < -0.10 && ax < 0.82) {
    if (z <= -1.05 && z >= -1.88) return 'basisphenoid';
    if (z <= -0.32 && z > -1.05) {
      return ax > 0.32 && y < -0.35 ? 'pterygoid' : 'presphenoid';
    }
    if (z > -0.32 && z <= 0.92 && y < -0.22) return 'palatine';
  }

  if (z > 0.55) return 'maxilla';
  if (z < -0.55) return y > 0.35 ? 'parietal' : 'temporal';
  return 'frontal';
}

export function classifyMandiblePoint(x, y, z) {
  if (z > 0.25 && y > -0.78 && Math.abs(x) < 1.15) {
    if (z > 2.25 && y > -0.62) return 'dentition';
    if (z <= 2.25 && z > 0.25 && y > -0.70) return 'dentition';
  }
  return 'mandible';
}

/**
 * Computes fast 3D Voxel Ambient Occlusion (AO) so every foramen canal, orbit,
 * suture groove, nasal concha, and alveolar socket has deep, realistic CT-render contrast!
 */
export function buildVertexBoneAndAOMap(geometry, isMandible = false) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const count = pos.count;

  const boneIndices = new Uint8Array(count);
  const aoValues = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  // Build 48x48x48 spatial occupancy grid over skull bounding box
  const RES = 48;
  const minX = -2.35, maxX = 2.35;
  const minY = -2.05, maxY = 2.05;
  const minZ = -3.35, maxZ = 3.35;
  const invX = RES / (maxX - minX);
  const invY = RES / (maxY - minY);
  const invZ = RES / (maxZ - minZ);
  const grid = new Uint8Array(RES * RES * RES);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const boneId = isMandible ? classifyMandiblePoint(x, y, z) : classifyCraniumPoint(x, y, z);
    boneIndices[i] = BONE_ID_TO_INDEX[boneId] ?? 0;

    const gx = Math.floor((x - minX) * invX);
    const gy = Math.floor((y - minY) * invY);
    const gz = Math.floor((z - minZ) * invZ);
    if (gx >= 0 && gx < RES && gy >= 0 && gy < RES && gz >= 0 && gz < RES) {
      grid[(gz * RES + gy) * RES + gx] = 1;
    }
  }

  // Sample along outward normal & hemisphere offsets to detect cavities, foramina & fossae
  const sampleDists = [0.14, 0.28, 0.48, 0.72];
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    let occ = 0;
    for (let s = 0; s < sampleDists.length; s++) {
      const d = sampleDists[s];
      const sx = x + nx * d;
      const sy = y + ny * d;
      const sz = z + nz * d;
      const gx = Math.floor((sx - minX) * invX);
      const gy = Math.floor((sy - minY) * invY);
      const gz = Math.floor((sz - minZ) * invZ);
      if (gx >= 0 && gx < RES && gy >= 0 && gy < RES && gz >= 0 && gz < RES) {
        if (grid[(gz * RES + gy) * RES + gx]) {
          occ += 1.0 - s * 0.16;
        }
      }
    }

    // Subtle inward-facing cavity boost (orbits, nasal cavity, foramina walls)
    const rLen = Math.hypot(x, y, z) || 1;
    const radialDot = (nx * x + ny * y + nz * z) / rLen;
    const inwardPenalty = radialDot < 0 ? Math.min(0.45, -radialDot * 0.42) : 0;

    // Combine into rich medical CT AO range [0.32 .. 1.05]
    const rawAo = 1.04 - occ * 0.22 - inwardPenalty;
    aoValues[i] = Math.max(0.30, Math.min(1.06, rawAo));
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return { boneIndices, aoValues };
}

/**
 * Updates vertex colors with baked CT Cavity AO + Bone Mode + Selection/Hover highlight
 */
export function paintHrctVertexColors(
  geometry,
  boneIndices,
  aoValues,
  { renderMode, selectedBoneId, hoveredBoneId }
) {
  const colorAttr = geometry.attributes.color;
  if (!colorAttr || !boneIndices) return;

  const arr = colorAttr.array;
  const selIdx = selectedBoneId ? BONE_ID_TO_INDEX[selectedBoneId] : -1;
  const hovIdx = hoveredBoneId ? BONE_ID_TO_INDEX[hoveredBoneId] : -1;
  const dentIdx = BONE_ID_TO_INDEX.dentition;

  const tableR = new Float32Array(INDEX_TO_BONE_ID.length);
  const tableG = new Float32Array(INDEX_TO_BONE_ID.length);
  const tableB = new Float32Array(INDEX_TO_BONE_ID.length);

  const tmp = new THREE.Color();
  const selTint = new THREE.Color('#38bdf8');
  const hovTint = new THREE.Color('#7dd3fc');

  for (let i = 0; i < INDEX_TO_BONE_ID.length; i++) {
    const id = INDEX_TO_BONE_ID[i];
    if (renderMode === 'atlas') {
      tmp.set(SKULL_BONES[id].color);
    } else {
      // Realistic warm medical CT bone ivory + crisp bright tooth enamel
      tmp.set(i === dentIdx ? '#f6f2e8' : '#e6d7b9');
    }

    if (i === selIdx) {
      tmp.lerp(selTint, renderMode === 'atlas' ? 0.35 : 0.42);
    } else if (i === hovIdx) {
      tmp.lerp(hovTint, 0.22);
    }

    tableR[i] = tmp.r;
    tableG[i] = tmp.g;
    tableB[i] = tmp.b;
  }

  const count = boneIndices.length;
  for (let i = 0; i < count; i++) {
    const bi = boneIndices[i];
    const ao = aoValues ? aoValues[i] : 1;
    // Slight warm sepia shift inside deep crevices/foramina (like real bone!)
    const warmR = Math.min(1, ao * 1.02);
    const warmG = Math.min(1, ao * 0.99);
    const warmB = Math.min(1, ao * 0.94);
    const o = i * 3;
    arr[o] = tableR[bi] * warmR;
    arr[o + 1] = tableG[bi] * warmG;
    arr[o + 2] = tableB[bi] * warmB;
  }

  colorAttr.needsUpdate = true;
}
