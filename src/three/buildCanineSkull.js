import * as THREE from 'three';
import { SKULL_BONES } from '../data/canineSkullData';

// Generate organic bone surface micro-texture (CT-render aesthetic)
function createBoneTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#e6d8be';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle organic periosteal grain & micro-pores
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 3.2;
    const shade = rand() > 0.5 ? 255 : 160;
    cCtx.fillStyle = `rgba(${shade}, ${shade - 12}, ${shade - 28}, ${0.03 + rand() * 0.04})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bVal = Math.floor(110 + rand() * 40);
    bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.18)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine directional fibrous streaks
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 22;
    cCtx.strokeStyle = `rgba(185, 165, 132, 0.06)`;
    cCtx.lineWidth = 0.8;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + len, y + (rand() - 0.5) * 4);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

// Helper to deform a BufferGeometry vertex-by-vertex
function deformGeometry(geo, fn) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    fn(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Helper to create a curved tube along 3D points with variable radius
function createTaperedTube(points, radiusFn, tubularSegments = 28, radialSegments = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn;
    const rx = Array.isArray(r) ? r[0] : r;
    const ry = Array.isArray(r) ? r[1] : r;

    for (let j = 0; j <= radialSegments; j++) {
      const u = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(u);
      const cos = Math.cos(u);
      const vx = center.x + rx * cos * N.x + ry * sin * B.x;
      const vy = center.y + rx * cos * N.y + ry * sin * B.y;
      const vz = center.z + rx * cos * N.z + ry * sin * B.z;
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegments);
    }
  }

  const ring = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Create a sculpted canine tooth geometry
function createToothGeo(type) {
  if (type === 'canine') {
    const geo = createTaperedTube(
      [
        [0, 0.14, 0],
        [0, -0.04, 0.02],
        [0, -0.24, -0.01],
        [0, -0.44, -0.07],
      ],
      (t) => 0.115 * Math.pow(1 - t, 0.72) + 0.012,
      14,
      10
    );
    return geo;
  }
  if (type === 'carnassial') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.24, 0.08);
    shape.lineTo(0.26, 0.08);
    shape.lineTo(0.22, -0.14);
    shape.lineTo(0.06, -0.26);
    shape.lineTo(-0.08, -0.14);
    shape.lineTo(-0.2, -0.2);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.08);
    geo.rotateY(Math.PI / 2);
    return geo;
  }
  if (type === 'premolar') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.14, 0.06);
    shape.lineTo(0.14, 0.06);
    shape.lineTo(0.09, -0.08);
    shape.lineTo(0.0, -0.17);
    shape.lineTo(-0.09, -0.08);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.045);
    geo.rotateY(Math.PI / 2);
    return geo;
  }
  if (type === 'molar') {
    const geo = new THREE.BoxGeometry(0.18, 0.16, 0.2, 3, 2, 3);
    deformGeometry(geo, (v) => {
      if (v.y < 0) {
        v.x *= 0.85;
        v.z *= 0.85;
      }
      v.y += Math.sin(v.x * 16) * 0.015;
    });
    return geo;
  }
  // Incisor
  const geo = new THREE.ConeGeometry(0.055, 0.18, 8);
  geo.rotateX(Math.PI);
  geo.scale(0.95, 1, 0.72);
  return geo;
}

/**
 * Builds the complete segmented 3D Canine Skull (Mesaticephalic Dog)
 * Returns { rootGroup, jawPivotGroup, boneGroups, boneMaterials, foramenMeshes }
 */
export function buildCanineSkull() {
  const { map: boneMap, bumpMap: boneBump } = createBoneTextures();

  const rootGroup = new THREE.Group();
  rootGroup.name = 'CanineSkullRoot';

  const craniumGroup = new THREE.Group();
  craniumGroup.name = 'CraniumGroup';
  rootGroup.add(craniumGroup);

  // Jaw pivot centered precisely at the canine TMJ condylar axis
  const jawPivotGroup = new THREE.Group();
  jawPivotGroup.name = 'JawPivotGroup';
  jawPivotGroup.position.set(0, -0.34, -1.22);
  rootGroup.add(jawPivotGroup);

  // Create one PBR material per bone ID so we can toggle CT-Bone vs Color-Atlas, Highlight, and Opacity cleanly
  const boneMaterials = {};
  const boneGroups = {};

  Object.values(SKULL_BONES).forEach((bone) => {
    const isTeeth = bone.id === 'dentition';
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isTeeth ? '#f4f0e4' : '#e4d6bc'),
      map: isTeeth ? null : boneMap,
      bumpMap: isTeeth ? null : boneBump,
      bumpScale: isTeeth ? 0 : 0.018,
      roughness: isTeeth ? 0.22 : 0.62,
      metalness: isTeeth ? 0.05 : 0.04,
      transparent: false,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    boneMaterials[bone.id] = mat;

    const grp = new THREE.Group();
    grp.name = `Bone_${bone.id}`;
    grp.userData = {
      boneId: bone.id,
      basePosition: new THREE.Vector3(0, 0, 0),
      explodeVec: new THREE.Vector3(...(bone.explodeVec || [0, 0, 0])),
    };
    boneGroups[bone.id] = grp;

    if (bone.id === 'mandible') {
      jawPivotGroup.add(grp);
    } else {
      craniumGroup.add(grp);
    }
  });

  // Special subgroup for lower teeth so they rotate with the mandible!
  const lowerTeethGroup = new THREE.Group();
  lowerTeethGroup.name = 'LowerDentitionSubgroup';
  jawPivotGroup.add(lowerTeethGroup);

  // Dark recess material for foramina (infraorbital, mental, foramen magnum, acoustic meatus)
  const foramenMat = new THREE.MeshStandardMaterial({
    color: '#12100e',
    roughness: 0.95,
    metalness: 0,
  });

  const addMesh = (boneId, geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], side = 'center', parent = null, matOverride = null } = {}) => {
    const mesh = new THREE.Mesh(geo, matOverride || boneMaterials[boneId]);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { boneId, side, isForamen: Boolean(matOverride) };
    (parent || boneGroups[boneId]).add(mesh);
    return mesh;
  };

  // Helper to mirror paired left/right meshes (+X = Left, -X = Right)
  const addPaired = (boneId, buildGeoFn, opts = {}) => {
    [1, -1].forEach((s) => {
      const geo = buildGeoFn(s);
      const side = s === 1 ? 'left' : 'right';
      const pos = opts.pos ? [opts.pos[0] * s, opts.pos[1], opts.pos[2]] : [0, 0, 0];
      const rot = opts.rot ? [opts.rot[0], opts.rot[1] * s, opts.rot[2] * s] : [0, 0, 0];
      addMesh(boneId, geo, { ...opts, pos, rot, side });
    });
  };

  // =========================================================================
  // 1. PARIETAL BONES (Cranial Vault Dome + External Sagittal Crest)
  // =========================================================================
  addPaired('parietal', (s) => {
    const geo = new THREE.SphereGeometry(1.0, 26, 20, 0, Math.PI, 0, Math.PI * 0.72);
    deformGeometry(geo, (v) => {
      // Orient half-dome laterally
      const lx = Math.abs(v.z);
      const ly = v.y;
      const lz = v.x;
      // Elongated ovoid canine cranium
      let x = lx * 1.12;
      let y = ly * 0.96 + 0.56;
      let z = lz * 1.28 - 1.26;
      // Taper slightly caudally toward nuchal crest
      const caudalFactor = THREE.MathUtils.clamp((-z - 0.8) / 1.8, 0, 1);
      x *= 1 - caudalFactor * 0.16;
      // Subtle temporal fossa concavity on lateral mid-wall
      if (x > 0.55 && y > 0.45 && y < 1.25) {
        x -= 0.07 * Math.sin(((y - 0.45) / 0.8) * Math.PI);
      }
      v.set(x * s, y, z);
    });
    return geo;
  });

  // External Sagittal Crest (midline ridge flush along Parietal -> Interparietal)
  const sagittalCrestGeo = createTaperedTube(
    [
      [0, 1.44, -0.32],
      [0, 1.50, -1.05],
      [0, 1.46, -1.82],
      [0, 1.24, -2.52],
    ],
    (t) => [0.065 + t * 0.03, 0.10 + Math.sin(t * Math.PI) * 0.05],
    22,
    10
  );
  addMesh('parietal', sagittalCrestGeo, { side: 'center' });

  // =========================================================================
  // 2. FRONTAL BONES (Forehead, Stop/Nasion, Supraorbital Margin, Zygomatic Process)
  // =========================================================================
  addPaired('frontal', (s) => {
    const geo = new THREE.SphereGeometry(1.0, 24, 18, 0, Math.PI, 0, Math.PI * 0.75);
    deformGeometry(geo, (v) => {
      const lx = Math.abs(v.z);
      const ly = v.y;
      const lz = v.x;
      let x = lx * 0.96;
      let y = ly * 0.78 + 0.72;
      let z = lz * 0.92 + 0.22;
      // Slope down rostrally at the canine "stop" (Nasion)
      if (z > 0.35) {
        const t = THREE.MathUtils.clamp((z - 0.35) / 0.8, 0, 1);
        y -= t * 0.42;
        x *= 1 - t * 0.32;
      }
      // Medial orbital depression
      if (z > -0.05 && z < 0.85 && y < 0.92 && x > 0.48) {
        x -= 0.14 * Math.sin(((z + 0.05) / 0.9) * Math.PI);
      }
      v.set(x * s, y, z);
    });
    return geo;
  });

  // Zygomatic process of Frontal bone (projects caudolaterally over the orbit)
  addPaired('frontal', (s) =>
    createTaperedTube(
      [
        [0.56 * s, 1.22, 0.38],
        [0.90 * s, 1.12, 0.30],
        [1.15 * s, 0.94, 0.10],
      ],
      (t) => [0.13 * (1 - t * 0.45), 0.08 * (1 - t * 0.4)],
      14,
      10
    )
  );

  // Temporal line curving from zygomatic process of frontal to sagittal crest
  addPaired('frontal', (s) =>
    createTaperedTube(
      [
        [1.06 * s, 0.98, 0.12],
        [0.65 * s, 1.32, -0.05],
        [0.06 * s, 1.50, -0.35],
      ],
      0.045,
      14,
      8
    )
  );

  // =========================================================================
  // 3. OCCIPITAL BONE (Nuchal Crest, Inion, Foramen Magnum, Condyles, Paracondylar)
  // =========================================================================
  // Squamous occipital wall + Nuchal crest shield
  const occShieldGeo = new THREE.SphereGeometry(1.0, 26, 20);
  deformGeometry(occShieldGeo, (v) => {
    v.x *= 0.98;
    v.y *= 0.82;
    v.z *= 0.38;
    // Taper dorsally into triangular canine occiput & external occipital protuberance
    if (v.y > 0) {
      const t = v.y / 0.82;
      v.x *= 1 - t * 0.42;
      v.z -= t * 0.22;
    }
    v.y += 0.42;
    v.z -= 2.28;
  });
  addMesh('occipital', occShieldGeo, { side: 'center' });

  // Prominent External Occipital Protuberance (Inion)
  const inionGeo = createTaperedTube(
    [
      [0, 1.28, -2.42],
      [0, 1.24, -2.74],
    ],
    (t) => [0.16 * (1 - t * 0.35), 0.14 * (1 - t * 0.35)],
    10,
    10
  );
  addMesh('occipital', inionGeo, { side: 'center' });

  // Nuchal Crest wings curving ventrolaterally
  addPaired('occipital', (s) =>
    createTaperedTube(
      [
        [0.04 * s, 1.24, -2.68],
        [0.52 * s, 0.98, -2.56],
        [0.88 * s, 0.45, -2.35],
        [0.92 * s, -0.08, -2.18],
      ],
      (t) => 0.085 - t * 0.02,
      16,
      10
    )
  );

  // Foramen Magnum (real dark opening + bony torus rim)
  const fmRimGeo = new THREE.TorusGeometry(0.32, 0.075, 12, 24);
  addMesh('occipital', fmRimGeo, { pos: [0, -0.06, -2.54], rot: [0.15, 0, 0], side: 'center' });
  const fmHoleGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20);
  fmHoleGeo.rotateX(Math.PI / 2 + 0.15);
  addMesh('occipital', fmHoleGeo, { pos: [0, -0.06, -2.48], side: 'center', matOverride: foramenMat });

  // Paired Occipital Condyles flanking Foramen Magnum
  addPaired('occipital', (s) => {
    const geo = new THREE.SphereGeometry(0.22, 16, 14);
    geo.scale(0.82, 1.25, 0.95);
    deformGeometry(geo, (v) => {
      v.x += 0.41 * s;
      v.y -= 0.16;
      v.z -= 2.55;
    });
    return geo;
  });

  // Paired Paracondylar (Jugular) Processes pointing ventrally behind tympanic bulla
  addPaired('occipital', (s) =>
    createTaperedTube(
      [
        [0.78 * s, -0.06, -2.26],
        [0.76 * s, -0.34, -2.30],
        [0.72 * s, -0.58, -2.34],
      ],
      (t) => [0.11 * (1 - t * 0.48), 0.08 * (1 - t * 0.45)],
      10,
      10
    )
  );

  // Basioccipital (ventral cranial floor between condyles and basisphenoid)
  const basioccGeo = new THREE.BoxGeometry(0.76, 0.22, 0.92, 6, 3, 6);
  deformGeometry(basioccGeo, (v) => {
    v.y -= 0.36;
    v.z -= 1.98;
    // Slight ventral convexity
    v.y -= Math.cos((v.x / 0.4) * Math.PI * 0.5) * 0.04;
  });
  addMesh('occipital', basioccGeo, { side: 'center' });

  // =========================================================================
  // 4. TEMPORAL BONES (Squamous, Tympanic Bulla, Acoustic Meatus, TMJ, Caudal Zygomatic Arch)
  // =========================================================================
  // Squamous temporal plate
  addPaired('temporal', (s) => {
    const geo = new THREE.SphereGeometry(0.68, 18, 14);
    geo.scale(0.45, 0.85, 1.18);
    deformGeometry(geo, (v) => {
      v.x += 0.88 * s;
      v.y += 0.16;
      v.z -= 1.48;
    });
    return geo;
  });

  // Zygomatic process of Temporal bone (caudal half of zygomatic arch)
  addPaired('temporal', (s) =>
    createTaperedTube(
      [
        [1.06 * s, -0.10, -1.68],
        [1.42 * s, -0.12, -1.35],
        [1.68 * s, 0.02, -0.88],
        [1.76 * s, 0.14, -0.32],
      ],
      (t) => [0.10 + Math.sin(t * Math.PI) * 0.03, 0.16 - t * 0.02],
      18,
      10
    )
  );

  // Prominent rounded Tympanic Bulla (classic ventral landmark in dogs!)
  addPaired('temporal', (s) => {
    const geo = new THREE.SphereGeometry(0.35, 20, 16);
    geo.scale(0.88, 0.86, 1.15);
    deformGeometry(geo, (v) => {
      v.x += 0.76 * s;
      v.y -= 0.44;
      v.z -= 1.76;
    });
    return geo;
  });

  // External Acoustic Meatus (ear canal ring + dark opening)
  addPaired('temporal', (s) => {
    const geo = new THREE.TorusGeometry(0.14, 0.055, 10, 18);
    geo.rotateY(Math.PI / 2);
    deformGeometry(geo, (v) => {
      v.x += 1.08 * s;
      v.y -= 0.18;
      v.z -= 1.78;
    });
    return geo;
  });
  [1, -1].forEach((s) => {
    const hole = new THREE.CylinderGeometry(0.12, 0.12, 0.18, 14);
    hole.rotateZ(Math.PI / 2);
    addMesh('temporal', hole, {
      pos: [1.06 * s, -0.18, -1.78],
      side: s === 1 ? 'left' : 'right',
      matOverride: foramenMat,
    });
  });

  // Mandibular (Glenoid) Fossa & curved Retroarticular Process (TMJ socket!)
  addPaired('temporal', (s) =>
    createTaperedTube(
      [
        [0.98 * s, -0.18, -1.24],
        [1.26 * s, -0.16, -1.24],
        [1.42 * s, -0.22, -1.28],
      ],
      [0.14, 0.11],
      12,
      10
    )
  );
  // Retroarticular process curving down behind the condylar process
  addPaired('temporal', (s) =>
    createTaperedTube(
      [
        [1.24 * s, -0.18, -1.36],
        [1.22 * s, -0.34, -1.38],
        [1.16 * s, -0.44, -1.30],
      ],
      (t) => [0.14 * (1 - t * 0.2), 0.065],
      10,
      10
    )
  );

  // =========================================================================
  // 5. ZYGOMATIC BONE (Rostral Zygomatic Arch + Frontal Process = Incomplete Orbit)
  // =========================================================================
  addPaired('zygomatic', (s) =>
    createTaperedTube(
      [
        [1.76 * s, 0.14, -0.32],
        [1.68 * s, 0.20, 0.14],
        [1.36 * s, 0.16, 0.62],
        [0.92 * s, 0.14, 0.98],
      ],
      (t) => [0.10, 0.17 + Math.sin(t * Math.PI) * 0.04],
      20,
      10
    )
  );

  // Frontal process of Zygomatic bone (points dorsally toward frontal zygomatic process)
  addPaired('zygomatic', (s) =>
    createTaperedTube(
      [
        [1.62 * s, 0.22, 0.22],
        [1.56 * s, 0.44, 0.18],
      ],
      (t) => [0.09 * (1 - t * 0.55), 0.08 * (1 - t * 0.5)],
      10,
      10
    )
  );

  // =========================================================================
  // 6. LACRIMAL BONE (Medial Orbital Rim)
  // =========================================================================
  addPaired('lacrimal', (s) => {
    const geo = new THREE.SphereGeometry(0.24, 14, 12);
    geo.scale(0.62, 1.05, 0.92);
    deformGeometry(geo, (v) => {
      v.x += 0.64 * s;
      v.y += 0.48;
      v.z += 0.90;
    });
    return geo;
  });

  // =========================================================================
  // 7. NASAL BONES (Elongated Nasal Bridge + Nasoincisive Notch)
  // =========================================================================
  addPaired('nasal', (s) => {
    const geo = createTaperedTube(
      [
        [0.08 * s, 0.88, 0.95],
        [0.14 * s, 0.72, 1.55],
        [0.18 * s, 0.60, 2.25],
        [0.16 * s, 0.54, 2.86],
      ],
      (t) => [0.12 + t * 0.08, 0.065],
      20,
      10
    );
    return geo;
  });

  // =========================================================================
  // 8. MAXILLA (Snout Lateral Walls, Hard Palate, Infraorbital Foramen, Alveolar Ridge)
  // =========================================================================
  addPaired('maxilla', (s) => {
    // Sculpted snout wall shell
    const geo = new THREE.BoxGeometry(0.42, 0.84, 2.08, 8, 8, 16);
    deformGeometry(geo, (v) => {
      // Normalize z in [-1, 1] -> rostral (+1) to caudal (-1)
      const nz = v.z / 1.04; // -1 caudal (z=0.72), +1 rostral (z=2.80)
      const ny = v.y / 0.42; // -1 ventral, +1 dorsal
      const tRostral = (nz + 1) * 0.5; // 0 caudal -> 1 rostral

      // Width tapers smoothly from cheek (0.86) to snout (0.50)
      const baseW = THREE.MathUtils.lerp(0.86, 0.46, tRostral);
      // Slight inward pinch just rostral to P4 (classic dog muzzle taper)
      const pinch = Math.sin(tRostral * Math.PI) * 0.08;
      // Dorsal roof curves medially toward nasal bone
      const dorsalCurve = ny > 0 ? ny * ny * 0.24 : 0;

      const xOut = baseW - pinch - dorsalCurve;
      const xIn = Math.max(0.18, xOut - 0.16);
      const x = v.x > 0 ? xOut : xIn;

      // Dorsal slope of muzzle drops from orbit down toward nose
      const yTop = THREE.MathUtils.lerp(0.68, 0.44, tRostral);
      const yBot = THREE.MathUtils.lerp(-0.24, -0.18, tRostral);
      const y = THREE.MathUtils.lerp(yBot, yTop, (ny + 1) * 0.5);
      const z = 1.76 + v.z;

      v.set(x * s, y, z);
    });
    return geo;
  });

  // Palatine process of Maxilla (rostral 2/3 of Hard Palate)
  addPaired('maxilla', (s) => {
    const geo = new THREE.BoxGeometry(0.62, 0.09, 1.85, 6, 2, 10);
    deformGeometry(geo, (v) => {
      const tRostral = (v.z + 0.925) / 1.85;
      const maxX = THREE.MathUtils.lerp(0.76, 0.44, tRostral);
      const nx = (v.x + 0.31) / 0.62; // 0 midline -> 1 lateral
      v.x = nx * maxX * s;
      v.y -= 0.22;
      v.z += 1.82;
    });
    return geo;
  });

  // Prominent Infraorbital Foramen (recessed dark oval above P3 on each side!)
  [1, -1].forEach((s) => {
    const iof = new THREE.CylinderGeometry(0.085, 0.085, 0.14, 14);
    iof.rotateX(Math.PI / 2);
    iof.rotateY(0.32 * s);
    addMesh('maxilla', iof, {
      pos: [0.73 * s, 0.20, 1.54],
      scale: [0.85, 1.25, 1],
      side: s === 1 ? 'left' : 'right',
      matOverride: foramenMat,
    });
  });

  // =========================================================================
  // 9. INCISIVE BONE / PREMAXILLA (Rostral Snout Tip + Nasal Aperture + Palatine Fissure)
  // =========================================================================
  // Horseshoe rostral alveolar arch
  addPaired('incisive', (s) =>
    createTaperedTube(
      [
        [0.01 * s, -0.08, 3.30],
        [0.24 * s, -0.09, 3.22],
        [0.44 * s, -0.12, 3.00],
        [0.50 * s, -0.15, 2.74],
      ],
      [0.14, 0.16],
      16,
      10
    )
  );

  // Nasal process of Incisive bone sweeping caudodorsally beside nasal aperture
  addPaired('incisive', (s) =>
    createTaperedTube(
      [
        [0.36 * s, 0.02, 3.10],
        [0.42 * s, 0.28, 2.86],
        [0.34 * s, 0.48, 2.50],
        [0.24 * s, 0.56, 2.18],
      ],
      (t) => [0.09 * (1 - t * 0.35), 0.08 * (1 - t * 0.3)],
      14,
      10
    )
  );

  // Ventral incisive palate + dark palatine fissure openings
  addPaired('incisive', (s) => {
    const geo = new THREE.BoxGeometry(0.36, 0.08, 0.46);
    geo.translate(0.18 * s, -0.17, 2.98);
    return geo;
  });
  [1, -1].forEach((s) => {
    const pf = new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10);
    addMesh('incisive', pf, {
      pos: [0.13 * s, -0.18, 2.95],
      scale: [0.75, 1, 1.8],
      side: s === 1 ? 'left' : 'right',
      matOverride: foramenMat,
    });
  });

  // =========================================================================
  // 10. PALATINE, PTERYGOID, VOMER, PRESPHENOID, BASISPHENOID, ETHMOID & CONCHAE
  // =========================================================================
  // Palatine horizontal lamina (caudal 1/3 of hard palate) + perpendicular lamina
  addPaired('palatine', (s) => {
    const geo = new THREE.BoxGeometry(0.68, 0.09, 0.96, 6, 2, 6);
    deformGeometry(geo, (v) => {
      const nx = (v.x + 0.34) / 0.68;
      const tCaud = (0.48 - v.z) / 0.96;
      const maxX = THREE.MathUtils.lerp(0.76, 0.46, tCaud);
      v.x = nx * maxX * s;
      v.y -= 0.24;
      v.z += 0.52;
    });
    return geo;
  });
  addPaired('palatine', (s) => {
    const geo = new THREE.BoxGeometry(0.08, 0.52, 0.88);
    geo.translate(0.40 * s, 0.04, 0.25);
    return geo;
  });

  // Pterygoid plates flanking the choanae + ventral Hamulus hook
  addPaired('pterygoid', (s) =>
    createTaperedTube(
      [
        [0.36 * s, -0.12, -0.05],
        [0.38 * s, -0.34, -0.35],
        [0.34 * s, -0.52, -0.58],
      ],
      (t) => [0.055, 0.13 * (1 - t * 0.4)],
      12,
      8
    )
  );

  // Vomer (midline nasal floor keel)
  const vomerGeo = new THREE.BoxGeometry(0.07, 0.24, 1.85);
  vomerGeo.translate(0, -0.08, 0.95);
  addMesh('vomer', vomerGeo, { side: 'center' });

  // Presphenoid (rostral cranial base, houses optic canals)
  const presphGeo = new THREE.BoxGeometry(0.56, 0.34, 0.72, 4, 4, 4);
  presphGeo.translate(0, -0.14, -0.32);
  addMesh('presphenoid', presphGeo, { side: 'center' });

  // Basisphenoid (caudal cranial base, sella turcica, alar wings)
  const basisphGeo = new THREE.BoxGeometry(0.86, 0.28, 0.84, 6, 3, 6);
  basisphGeo.translate(0, -0.30, -1.12);
  addMesh('basisphenoid', basisphGeo, { side: 'center' });
  // Orbital & Alar foramina visual dark recesses
  [1, -1].forEach((s) => {
    const optF = new THREE.SphereGeometry(0.065, 10, 10);
    addMesh('presphenoid', optF, { pos: [0.34 * s, -0.04, -0.25], side: s === 1 ? 'left' : 'right', matOverride: foramenMat });
    const ovalF = new THREE.SphereGeometry(0.07, 10, 10);
    addMesh('basisphenoid', ovalF, { pos: [0.46 * s, -0.28, -1.10], side: s === 1 ? 'left' : 'right', matOverride: foramenMat });
  });

  // Ethmoid (Cribriform plate + scrolled Nasal Conchae visible rostrally & in sagittal view!)
  const cribriformGeo = new THREE.CylinderGeometry(0.42, 0.40, 0.10, 18);
  cribriformGeo.rotateX(Math.PI / 2 - 0.35);
  addMesh('ethmoid', cribriformGeo, { pos: [0, 0.32, 0.36], side: 'center' });

  // Ethmoidal perpendicular plate (bony nasal septum)
  const septumGeo = new THREE.BoxGeometry(0.045, 0.56, 1.15);
  septumGeo.translate(0, 0.24, 1.02);
  addMesh('ethmoid', septumGeo, { side: 'center' });

  // Intricate scrolled Nasal Conchae (Turbinates) inside the nasal cavity
  [1, -1].forEach((s) => {
    const side = s === 1 ? 'left' : 'right';
    [0.08, 0.26, 0.42].forEach((yOff, idx) => {
      const scrollGeo = createTaperedTube(
        [
          [0.14 * s, yOff + 0.04, 0.58],
          [(0.22 + idx * 0.02) * s, yOff, 1.35],
          [(0.18 + idx * 0.015) * s, yOff - 0.06, 2.22],
          [0.14 * s, yOff - 0.08, 2.68],
        ],
        (t) => [0.055 - t * 0.015, 0.055],
        16,
        8
      );
      addMesh('ethmoid', scrollGeo, { side });
    });
  });

  // =========================================================================
  // 11. MANDIBLE (Body + Ramus + Coronoid + Condylar + Angular + Symphysis + Mental Foramina)
  // Coordinates inside jawPivotGroup (origin at TMJ: y = -0.34, z = -1.22)!
  // So world(x, y, z) -> local(x, y + 0.34, z + 1.22)
  // =========================================================================
  const jawY = (wy) => wy + 0.34;
  const jawZ = (wz) => wz + 1.22;

  // Mandibular Body (curved horizontal bar from ramus to mandibular symphysis)
  addPaired('mandible', (s) =>
    createTaperedTube(
      [
        [1.04 * s, jawY(-0.76), jawZ(-0.55)],
        [0.92 * s, jawY(-0.84), jawZ(0.35)],
        [0.74 * s, jawY(-0.84), jawZ(1.35)],
        [0.54 * s, jawY(-0.78), jawZ(2.25)],
        [0.24 * s, jawY(-0.72), jawZ(2.86)],
        [0.02 * s, jawY(-0.68), jawZ(3.00)],
      ],
      (t) => {
        const h = THREE.MathUtils.lerp(0.27, 0.16, t);
        const w = THREE.MathUtils.lerp(0.11, 0.10, t);
        return [w, h];
      },
      26,
      12
    )
  );

  // Mandibular Ramus with tall Coronoid Process + Angular Process (Extruded anatomical profile!)
  addPaired('mandible', (s) => {
    const shape = new THREE.Shape();
    // 2D shape in (zLocal, yLocal) plane
    shape.moveTo(jawZ(-0.42), jawY(-0.52)); // Ro-dorsal start of ramus behind M3
    shape.quadraticCurveTo(jawZ(-0.52), jawY(0.15), jawZ(-0.74), jawY(0.56)); // Coronoid crest rising high!
    shape.quadraticCurveTo(jawZ(-0.98), jawY(0.62), jawZ(-1.08), jawY(0.28)); // Rounded apex of Coronoid process
    shape.quadraticCurveTo(jawZ(-1.06), jawY(-0.08), jawZ(-1.20), jawY(-0.26)); // Mandibular notch -> Condylar neck
    shape.lineTo(jawZ(-1.24), jawY(-0.44)); // Below condyle
    shape.quadraticCurveTo(jawZ(-1.14), jawY(-0.66), jawZ(-1.32), jawY(-0.82)); // Hooked Angular process!
    shape.quadraticCurveTo(jawZ(-1.08), jawY(-0.96), jawZ(-0.52), jawY(-0.92)); // Ventral border
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    // Rotate so shape X -> Z, shape Y -> Y, extrude Z -> X
    geo.translate(0, 0, -0.07);
    geo.rotateY(-Math.PI / 2);
    // Shift laterally to align with body & TMJ
    deformGeometry(geo, (v) => {
      v.x += 1.05 * s;
    });
    return geo;
  });

  // Transverse Cylindrical Condylar Process (Head of Mandible — sits right at jawPivot origin y=0, z=0!)
  addPaired('mandible', (s) => {
    const geo = new THREE.CylinderGeometry(0.115, 0.105, 0.44, 16);
    geo.rotateZ(Math.PI / 2);
    geo.translate(1.16 * s, jawY(-0.34), jawZ(-1.22));
    return geo;
  });

  // Mental Foramina (rostral, middle, caudal — 3 dark dots on lateral mandibular body!)
  [1, -1].forEach((s) => {
    const side = s === 1 ? 'left' : 'right';
    [
      [0.64 * s, jawY(-0.78), jawZ(2.08), 0.048], // Middle mental foramen (largest, under P2!)
      [0.44 * s, jawY(-0.74), jawZ(2.58), 0.034], // Rostral mental foramen
      [0.74 * s, jawY(-0.82), jawZ(1.52), 0.032], // Caudal mental foramen
    ].forEach(([mx, my, mz, r]) => {
      const mf = new THREE.SphereGeometry(r, 10, 10);
      addMesh('mandible', mf, { pos: [mx, my, mz], side, matOverride: foramenMat });
    });
  });

  // =========================================================================
  // 12. CANINE DENTITION (Permanent Formula: 2 × I3/3 C1/1 P4/4 M2/3 = 42 Teeth!)
  // =========================================================================
  [1, -1].forEach((s) => {
    const side = s === 1 ? 'left' : 'right';

    // --- UPPER ARCH (on Cranium) ---
    // Upper Incisors I1, I2, I3
    [
      [0.10, -0.22, 3.28, 0.85],
      [0.23, -0.22, 3.22, 0.95],
      [0.37, -0.24, 3.09, 1.15],
    ].forEach(([tx, ty, tz, sc]) => {
      addMesh('dentition', createToothGeo('incisor'), {
        pos: [tx * s, ty, tz],
        rot: [0.18, 0, -0.1 * s],
        scale: [sc, sc, sc],
        side,
      });
    });

    // Upper Canine C1 (prominent curved fang)
    addMesh('dentition', createToothGeo('canine'), {
      pos: [0.51 * s, -0.22, 2.72],
      rot: [0.12, 0, -0.12 * s],
      side,
    });

    // Upper Premolars P1, P2, P3
    [
      [0.54, -0.24, 2.38, 0.65],
      [0.60, -0.26, 2.04, 0.9],
      [0.68, -0.28, 1.66, 1.05],
    ].forEach(([tx, ty, tz, sc]) => {
      addMesh('dentition', createToothGeo('premolar'), {
        pos: [tx * s, ty, tz],
        scale: [sc, sc, sc],
        side,
      });
    });

    // Upper Carnassial Tooth P4 (huge sectorial shearing blade!)
    addMesh('dentition', createToothGeo('carnassial'), {
      pos: [0.78 * s, -0.30, 1.18],
      scale: [1.05, 1.05, 1.05],
      side,
    });

    // Upper Molars M1, M2
    [
      [0.80, -0.28, 0.78, 1.0],
      [0.74, -0.26, 0.50, 0.72],
    ].forEach(([tx, ty, tz, sc]) => {
      addMesh('dentition', createToothGeo('molar'), {
        pos: [tx * s, ty, tz],
        scale: [sc, sc, sc],
        side,
      });
    });

    // --- LOWER ARCH (mounted in lowerTeethGroup so they rotate with Mandible!) ---
    // Lower Incisors I1, I2, I3
    [
      [0.09, jawY(-0.56), jawZ(2.96), 0.78],
      [0.20, jawY(-0.56), jawZ(2.90), 0.85],
      [0.32, jawY(-0.56), jawZ(2.79), 0.98],
    ].forEach(([tx, ty, tz, sc]) => {
      const geo = createToothGeo('incisor');
      geo.rotateX(Math.PI);
      addMesh('dentition', geo, {
        pos: [tx * s, ty, tz],
        rot: [-0.22, 0, 0.08 * s],
        scale: [sc, sc, sc],
        side,
        parent: lowerTeethGroup,
      });
    });

    // Lower Canine C1 (interlocks just rostral to Upper C1)
    const lowerCanineGeo = createToothGeo('canine');
    lowerCanineGeo.rotateX(Math.PI);
    addMesh('dentition', lowerCanineGeo, {
      pos: [0.43 * s, jawY(-0.58), jawZ(2.50)],
      rot: [-0.14, 0, 0.16 * s],
      scale: [0.92, 0.92, 0.92],
      side,
      parent: lowerTeethGroup,
    });

    // Lower Premolars P1, P2, P3, P4
    [
      [0.49, jawY(-0.60), jawZ(2.16), 0.62],
      [0.55, jawY(-0.62), jawZ(1.84), 0.85],
      [0.62, jawY(-0.62), jawZ(1.48), 0.95],
      [0.69, jawY(-0.62), jawZ(1.12), 1.05],
    ].forEach(([tx, ty, tz, sc]) => {
      const geo = createToothGeo('premolar');
      geo.rotateX(Math.PI);
      addMesh('dentition', geo, {
        pos: [tx * s, ty, tz],
        scale: [sc, sc, sc],
        side,
        parent: lowerTeethGroup,
      });
    });

    // Lower Carnassial Tooth M1 (massive shearing tooth!)
    const lowerCarnGeo = createToothGeo('carnassial');
    lowerCarnGeo.rotateX(Math.PI);
    addMesh('dentition', lowerCarnGeo, {
      pos: [0.76 * s, jawY(-0.60), jawZ(0.66)],
      scale: [1.05, 1.08, 1.05],
      side,
      parent: lowerTeethGroup,
    });

    // Lower Molars M2, M3
    [
      [0.82, jawY(-0.58), jawZ(0.24), 0.82],
      [0.84, jawY(-0.54), jawZ(0.00), 0.52],
    ].forEach(([tx, ty, tz, sc]) => {
      addMesh('dentition', createToothGeo('molar'), {
        pos: [tx * s, ty, tz],
        scale: [sc, sc, sc],
        side,
        parent: lowerTeethGroup,
      });
    });
  });

  // =========================================================================
  // 13. HYOID APPARATUS (Suspended ventrally beneath tympanic bullae)
  // =========================================================================
  // Basihyoid crossbar
  const basihyoidGeo = createTaperedTube(
    [
      [-0.32, -1.05, -0.95],
      [0, -1.08, -0.88],
      [0.32, -1.05, -0.95],
    ],
    0.036,
    12,
    8
  );
  addMesh('hyoid', basihyoidGeo, { side: 'center' });

  // Paired Stylohyoid -> Epihyoid -> Ceratohyoid chains + Thyrohyoid
  addPaired('hyoid', (s) =>
    createTaperedTube(
      [
        [0.64 * s, -0.52, -1.78], // Tympanohyoid junction near bulla
        [0.54 * s, -0.86, -1.52], // Stylohyoid
        [0.44 * s, -1.02, -1.24], // Epihyoid
        [0.32 * s, -1.05, -0.95], // Ceratohyoid -> Basihyoid
      ],
      0.032,
      16,
      8
    )
  );
  addPaired('hyoid', (s) =>
    createTaperedTube(
      [
        [0.30 * s, -1.05, -0.98],
        [0.42 * s, -1.14, -1.46], // Thyrohyoid extending toward larynx
      ],
      0.028,
      10,
      8
    )
  );

  return {
    rootGroup,
    craniumGroup,
    jawPivotGroup,
    boneGroups,
    lowerTeethGroup,
    boneMaterials,
  };
}
