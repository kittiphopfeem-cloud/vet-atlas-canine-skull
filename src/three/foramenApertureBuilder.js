import * as THREE from 'three';
import { SKULL_FORAMINA } from '../data/canineSkullData';

// Anatomically scaled [rx, ry] dimensions & raycast approach direction for ALL 30 foramina & canals
const FORAMEN_SPECS = {
  // Facial & Mandibular
  f_infraorbital: { rx: 0.125, ry: 0.155, dir: [-0.85, -0.1, -0.5] },
  f_mental_rostral: { rx: 0.064, ry: 0.052, dir: [-0.85, 0.15, -0.45] },
  f_mental_middle: { rx: 0.095, ry: 0.074, dir: [-0.95, 0.15, -0.2] },
  f_mental_caudal: { rx: 0.064, ry: 0.052, dir: [-0.95, 0.15, -0.1] },
  f_mandibular: { rx: 0.105, ry: 0.082, dir: [0.95, 0.05, 0.1] },

  // Palatal (Hard Palate)
  f_palatine_fissure: { rx: 0.078, ry: 0.145, dir: [0, 1, 0] },
  f_interincisive: { rx: 0.058, ry: 0.058, dir: [0, 1, 0] },
  f_major_palatine: { rx: 0.078, ry: 0.062, dir: [0, 1, 0] },
  f_minor_palatine: { rx: 0.062, ry: 0.052, dir: [0, 1, 0] },

  // Orbital & Pterygopalatine Fossa
  f_lacrimal: { rx: 0.078, ry: 0.07, dir: [-0.8, -0.2, -0.5] },
  f_maxillary: { rx: 0.095, ry: 0.084, dir: [-0.7, -0.1, -0.7] },
  f_sphenopalatine: { rx: 0.084, ry: 0.068, dir: [-0.9, -0.1, -0.2] },
  f_caudal_palatine: { rx: 0.074, ry: 0.062, dir: [-0.9, -0.1, -0.2] },
  f_ethmoidal: { rx: 0.064, ry: 0.055, dir: [-0.95, -0.1, -0.1] },
  f_optic_canal: { rx: 0.088, ry: 0.076, dir: [-0.85, -0.1, -0.45] },
  f_orbital_fissure: { rx: 0.115, ry: 0.084, dir: [-0.85, -0.05, -0.45] },

  // Cranial Base (Sphenoid & Ventral)
  f_rostral_alar: { rx: 0.098, ry: 0.08, dir: [-0.8, 0.1, -0.5] },
  f_caudal_alar: { rx: 0.085, ry: 0.072, dir: [-0.35, 0.85, 0.25] },
  f_oval: { rx: 0.108, ry: 0.084, dir: [-0.3, 0.92, 0.15] },
  f_foramen_lacerum: { rx: 0.095, ry: 0.074, dir: [-0.25, 0.94, 0.15] },
  f_musculotubal: { rx: 0.072, ry: 0.058, dir: [-0.3, 0.9, 0.2] },
  f_petrotympanic: { rx: 0.068, ry: 0.048, dir: [-0.4, 0.88, 0.15] },

  // Temporal & Occipital (Caudal)
  f_retroarticular: { rx: 0.072, ry: 0.062, dir: [-0.8, 0.35, 0.35] },
  f_acoustic_meatus: { rx: 0.185, ry: 0.155, dir: [-0.96, 0.05, 0.12] },
  f_stylomastoid: { rx: 0.082, ry: 0.07, dir: [-0.82, 0.45, 0.25] },
  f_mastoid_foramen: { rx: 0.068, ry: 0.06, dir: [-0.55, -0.15, 0.8] },
  f_jugular: { rx: 0.125, ry: 0.08, dir: [-0.25, 0.92, 0.2] },
  f_hypoglossal: { rx: 0.094, ry: 0.082, dir: [-0.22, 0.92, 0.25] },

  // Internal Cranial Cavity (Visible in Sagittal Cut & X-Ray!)
  f_internal_acoustic: { rx: 0.088, ry: 0.074, dir: [0.92, -0.1, -0.15], internal: true },
  f_trigeminal_canal: { rx: 0.082, ry: 0.068, dir: [0.92, -0.05, 0.15], internal: true },
  f_condyloid_canal: { rx: 0.076, ry: 0.066, dir: [0.92, -0.1, -0.2], internal: true },
};

function createForamenDepthTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.5);
  grad.addColorStop(0.0, 'rgba(3, 2, 2, 0.98)');
  grad.addColorStop(0.46, 'rgba(8, 5, 4, 0.96)');
  grad.addColorStop(0.68, 'rgba(34, 24, 16, 0.84)');
  grad.addColorStop(0.84, 'rgba(78, 58, 40, 0.36)');
  grad.addColorStop(1.0, 'rgba(78, 58, 40, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds bilateral surface-snapped 3D anatomical foramen depth apertures across
 * the real canine cranium & mandible so small foramina (Hypoglossal canal,
 * External acoustic meatus, Mental foramina x3, Stylomastoid, Oval, Optic, etc.)
 * read with ultra-crisp dark interior depth and beveled rims on the bone surface.
 */
export function buildForamenApertures({
  cranialMeshes,
  mandibleMesh,
  jawPivotOffset = [0, -0.34, -1.30],
}) {
  const craniumGroup = new THREE.Group();
  craniumGroup.name = 'ForamenAperturesCranium';

  const jawGroup = new THREE.Group();
  jawGroup.name = 'ForamenAperturesMandible';

  const depthTex = createForamenDepthTexture();
  const baseMat = new THREE.MeshBasicMaterial({
    map: depthTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: '#6e573e',
    roughness: 0.72,
    metalness: 0.04,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  const discGeo = new THREE.CircleGeometry(1, 24);
  const rimGeo = new THREE.TorusGeometry(0.76, 0.09, 8, 24);

  const raycaster = new THREE.Raycaster();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const items = [];

  // Ensure world matrices are fresh before raycasting
  cranialMeshes.forEach((m) => m.updateWorldMatrix(true, false));
  if (mandibleMesh) mandibleMesh.updateWorldMatrix(true, false);

  SKULL_FORAMINA.forEach((f) => {
    const spec = FORAMEN_SPECS[f.id];
    if (!spec) return;

    const sides = Math.abs(f.pos[0]) < 0.06 ? [0] : [1, -1];
    sides.forEach((side) => {
      const wx = side === 0 ? f.pos[0] : side * Math.abs(f.pos[0]);
      const wy = f.pos[1];
      const wz = f.pos[2];

      const worldPt = new THREE.Vector3(wx, wy, wz);
      const dir = new THREE.Vector3(
        side === 0 ? spec.dir[0] : side * spec.dir[0],
        spec.dir[1],
        spec.dir[2]
      ).normalize();

      const targets = f.attachedToJaw
        ? mandibleMesh
          ? [mandibleMesh]
          : []
        : cranialMeshes;

      let snappedPos = worldPt.clone();
      let surfNormal = dir.clone().negate();

      if (targets.length > 0) {
        const origin = worldPt.clone().addScaledVector(dir, -0.52);
        raycaster.set(origin, dir);
        const hits = raycaster.intersectObjects(targets, false);
        const bestHit = hits.find((h) => h.distance <= 1.05);
        if (bestHit) {
          snappedPos.copy(bestHit.point);
          if (bestHit.face?.normal) {
            const n = bestHit.face.normal.clone();
            n.transformDirection(bestHit.object.matrixWorld).normalize();
            if (n.dot(dir) > 0) n.negate();
            surfNormal.copy(n);
          }
        }
      }

      // Lift slightly above surface along normal to avoid z-fighting
      snappedPos.addScaledVector(surfNormal, 0.008);

      const holder = new THREE.Group();
      if (f.attachedToJaw) {
        holder.position.set(
          snappedPos.x - jawPivotOffset[0],
          snappedPos.y - jawPivotOffset[1],
          snappedPos.z - jawPivotOffset[2]
        );
      } else {
        holder.position.copy(snappedPos);
      }

      const quat = new THREE.Quaternion().setFromUnitVectors(zAxis, surfNormal);
      holder.quaternion.copy(quat);

      const disc = new THREE.Mesh(discGeo, baseMat);
      disc.scale.set(spec.rx, spec.ry, 1);
      holder.add(disc);

      // Subtle cortical bevel rim around the foramen mouth
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.scale.set(spec.rx, spec.ry, 0.45);
      rim.position.z = -0.002;
      holder.add(rim);

      holder.userData = {
        foramenId: f.id,
        boneId: f.boneId,
        side: side > 0 ? 'left' : side < 0 ? 'right' : 'center',
        attachedToJaw: Boolean(f.attachedToJaw),
        isInternal: Boolean(spec.internal),
      };

      if (f.attachedToJaw) jawGroup.add(holder);
      else craniumGroup.add(holder);

      items.push(holder);
    });
  });

  const sync = ({
    visible,
    hideCranium,
    hideMandible,
    hideZygomatic,
    sagittalCut,
    isolatedBoneId,
    ghostMode,
    planes,
  }) => {
    baseMat.clippingPlanes = planes;
    rimMat.clippingPlanes = planes;
    baseMat.opacity = ghostMode ? 0.56 : 0.99;
    rimMat.opacity = ghostMode ? 0.26 : 0.65;

    items.forEach((holder) => {
      const { boneId, side, attachedToJaw, isInternal } = holder.userData;
      let vis = visible;
      if (isInternal && !sagittalCut && !ghostMode) vis = false;
      if (attachedToJaw && hideMandible) vis = false;
      if (!attachedToJaw && hideCranium) vis = false;
      if (isolatedBoneId && isolatedBoneId !== boneId) vis = false;
      if (hideZygomatic && boneId === 'zygomatic') vis = false;
      if (sagittalCut && side === 'left') vis = false;
      holder.visible = vis;
    });
  };

  const dispose = () => {
    discGeo.dispose();
    rimGeo.dispose();
    baseMat.dispose();
    rimMat.dispose();
    depthTex.dispose();
  };

  return { craniumGroup, jawGroup, sync, dispose };
}
