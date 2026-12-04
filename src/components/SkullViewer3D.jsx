import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import {
  HRCT_TMJ_PIVOT,
  buildVertexBoneAndAOMap,
  classifyCraniumPoint,
  classifyMandiblePoint,
  paintHrctVertexColors,
} from '../three/hrctSkullClassifier';
import { SKULL_BONES, SKULL_FORAMINA, SKULL_LANDMARKS } from '../data/canineSkullData';

function mapCornellNodeName(name) {
  const n = name.toUpperCase();
  const side = n.startsWith('L-') ? 'left' : n.startsWith('R-') ? 'right' : 'center';
  const clean = n.replace(/^[LR]-/, '');
  const map = {
    BASISPHENOID: 'basisphenoid',
    PRESPHENOID: 'presphenoid',
    PALATINE: 'palatine',
    PTERYGOID: 'pterygoid',
    VOMER: 'vomer',
    OCCIPITAL: 'occipital',
    TEMPORAL: 'temporal',
    FRONTAL: 'frontal',
    PARIETAL: 'parietal',
    ZYGOMATIC: 'zygomatic',
    MAXILLA: 'maxilla',
    INCISIVE: 'incisive',
    NASAL: 'nasal',
  };
  return { boneId: map[clean] || 'frontal', side };
}

export default function SkullViewer3D({
  specimenMode, // 'cornell' (22-piece Micro-CT) | 'nih' (HRCT + Mandible)
  renderMode, // 'ct' | 'atlas'
  lang, // 'both' | 'en' | 'th'
  selectedBoneId,
  selectedLandmarkId,
  selectedForamenId,
  onSelectBone,
  onSelectLandmark,
  onSelectForamen,
  hideMandible,
  hideCranium,
  hideZygomatic,
  isolatedBoneId,
  jawOpenDeg,
  explodeAmount,
  sagittalCut,
  labelMode, // 'pins' | 'foramina' | 'all_lines' | 'off'
  showPlanes,
  cameraCommand,
  customModelUrl,
  quizPickMode,
}) {
  const containerRef = useRef(null);
  const pinElsRef = useRef(new Map());
  const lineElsRef = useRef(new Map());
  const labelElsRef = useRef(new Map());
  const overlayGroupRef = useRef(null);

  const [hoveredBone, setHoveredBone] = useState(null);
  const [hoveredPinId, setHoveredPinId] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [loadState, setLoadState] = useState({ loading: true, progress: 0, text: '', error: null });

  const activeItems = useMemo(() => {
    if (labelMode === 'foramina') {
      return SKULL_FORAMINA.map((f, idx) => ({ ...f, isForamen: true, num: idx + 1 }));
    }
    if (labelMode === 'pins' || labelMode === 'all_lines') {
      return SKULL_LANDMARKS.map((l, idx) => ({ ...l, isForamen: false, num: idx + 1 }));
    }
    return [];
  }, [labelMode]);

  const propsRef = useRef({});
  propsRef.current = {
    specimenMode,
    renderMode,
    lang,
    selectedBoneId,
    selectedLandmarkId,
    selectedForamenId,
    hoveredPinId,
    onSelectBone,
    onSelectLandmark,
    onSelectForamen,
    hideMandible,
    hideCranium,
    hideZygomatic,
    isolatedBoneId,
    jawOpenDeg,
    explodeAmount,
    sagittalCut,
    labelMode,
    activeItems,
    showPlanes,
    quizPickMode,
  };

  const sceneRefs = useRef({
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    // Cornell 22-bone Micro-CT group
    cornellRoot: null,
    cornellMeshes: [],
    cornellLoaded: false,
    // NIH HRCT + Mandible group
    nihRoot: null,
    nihJawPivot: null,
    craniumMesh: null,
    mandibleMesh: null,
    craniumData: null,
    mandibleData: null,
    nihLoaded: false,
    // Shared
    sagittalPlane: null,
    planesGroup: null,
    customGroup: null,
    hoveredId: null,
    flyAnim: null,
    isOrbiting: false,
  });

  const repaintColors = (overrideHover = undefined) => {
    const r = sceneRefs.current;
    const p = propsRef.current;
    const hov = overrideHover !== undefined ? overrideHover : r.hoveredId;

    // 1. Repaint Cornell 22 segmented bone materials
    r.cornellMeshes.forEach((mesh) => {
      const { boneId } = mesh.userData;
      const bone = SKULL_BONES[boneId];
      const isSel = p.selectedBoneId === boneId;
      const isHov = hov === boneId;
      const baseColor =
        p.renderMode === 'atlas' && bone
          ? new THREE.Color(bone.color)
          : new THREE.Color('#e6d7b9');
      mesh.material.color.copy(baseColor);
      if (isSel) {
        mesh.material.emissive.set('#2563eb');
        mesh.material.emissiveIntensity = 0.34;
      } else if (isHov) {
        mesh.material.emissive.set('#38bdf8');
        mesh.material.emissiveIntensity = 0.2;
      } else {
        mesh.material.emissive.set('#000000');
        mesh.material.emissiveIntensity = 0;
      }
    });

    // 2. Repaint NIH HRCT vertex colors
    if (r.craniumMesh && r.craniumData) {
      paintHrctVertexColors(
        r.craniumMesh.geometry,
        r.craniumData.boneIndices,
        r.craniumData.aoValues,
        { renderMode: p.renderMode, selectedBoneId: p.selectedBoneId, hoveredBoneId: hov }
      );
    }
    if (r.mandibleMesh && r.mandibleData) {
      paintHrctVertexColors(
        r.mandibleMesh.geometry,
        r.mandibleData.boneIndices,
        r.mandibleData.aoValues,
        { renderMode: p.renderMode, selectedBoneId: p.selectedBoneId, hoveredBoneId: hov }
      );
    }
  };

  // Helper to load Cornell 22-piece Micro-CT GLB on demand
  const loadCornellModel = () => {
    const r = sceneRefs.current;
    if (r.cornellLoaded || !r.cornellRoot) return;
    r.cornellLoaded = true;
    setLoadState({
      loading: true,
      progress: 12,
      text:
        propsRef.current.lang === 'en'
          ? 'Loading Cornell Micro-CT 22-Bone Canine Skull...'
          : 'กำลังโหลดโมเดล Micro-CT กะโหลกสุนัขแยก 22 ชิ้น (Cornell)...',
      error: null,
    });

    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}models/cornell_dog_skull.glb`,
      (gltf) => {
        const meshes = [];
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            const { boneId, side } = mapCornellNodeName(child.name);
            const bone = SKULL_BONES[boneId];
            // Compute local centroid for natural radial Explode vector
            child.geometry.computeBoundingBox();
            const center = new THREE.Vector3();
            child.geometry.boundingBox.getCenter(center);
            const explodeVec = bone?.explodeVec
              ? new THREE.Vector3(
                  (side === 'left' ? 1 : side === 'right' ? -1 : 0) * Math.max(0.45, Math.abs(bone.explodeVec[0])) +
                    (side === 'center' ? bone.explodeVec[0] : 0),
                  bone.explodeVec[1],
                  bone.explodeVec[2]
                )
              : center.clone().normalize().multiplyScalar(0.85);

            child.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#efe2c8'),
              vertexColors: Boolean(child.geometry.attributes.color),
              roughness: 0.42,
              metalness: 0.04,
              side: THREE.DoubleSide,
              clippingPlanes: [],
            });
            child.castShadow = true;
            child.receiveShadow = true;
            child.userData = { boneId, side, explodeVec };
            meshes.push(child);
          }
        });
        r.cornellRoot.add(gltf.scene);
        r.cornellMeshes = meshes;
        repaintColors(null);
        // Apply current visibility/cutaway immediately
        syncVisibility();
        setLoadState({ loading: false, progress: 100, text: '', error: null });
      },
      (xhr) => {
        if (xhr.total) {
          setLoadState((prev) => ({
            ...prev,
            progress: Math.round((xhr.loaded / xhr.total) * 100),
          }));
        }
      },
      (err) => {
        r.cornellLoaded = false;
        setLoadState({ loading: false, progress: 0, text: '', error: err?.message || 'โหลด Cornell Micro-CT ไม่สำเร็จ' });
      }
    );
  };

  // Helper to load NIH HRCT Cranium + Articulated Mandible STLs on demand
  const loadNihModel = () => {
    const r = sceneRefs.current;
    if (r.nihLoaded || !r.nihRoot) return;
    r.nihLoaded = true;
    setLoadState({
      loading: true,
      progress: 12,
      text: 'กำลังโหลด NIH HRCT กะโหลก + ขากรรไกรล่าง...',
      error: null,
    });

    const loader = new STLLoader();
    let p1 = 0, p2 = 0;
    const upd = () =>
      setLoadState((prev) => ({ ...prev, progress: Math.round((p1 + p2) * 50) }));
    const loadStl = (url, cb) =>
      new Promise((res, rej) => loader.load(url, res, (x) => x.total && cb(x.loaded / x.total), rej));

    Promise.all([
      loadStl(`${import.meta.env.BASE_URL}models/cranium_hrct.stl`, (v) => { p1 = v; upd(); }),
      loadStl(`${import.meta.env.BASE_URL}models/mandible_hrct.stl`, (v) => { p2 = v; upd(); }),
    ])
      .then(([craniumGeo, mandibleGeo]) => {
        craniumGeo.computeVertexNormals();
        const craniumData = buildVertexBoneAndAOMap(craniumGeo, false);
        const craniumMesh = new THREE.Mesh(
          craniumGeo,
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.46,
            metalness: 0.04,
            side: THREE.DoubleSide,
            clippingPlanes: [],
          })
        );
        craniumMesh.castShadow = true;
        craniumMesh.receiveShadow = true;
        r.nihRoot.add(craniumMesh);

        mandibleGeo.computeVertexNormals();
        const mandibleData = buildVertexBoneAndAOMap(mandibleGeo, true);
        mandibleGeo.translate(-HRCT_TMJ_PIVOT[0], -HRCT_TMJ_PIVOT[1], -HRCT_TMJ_PIVOT[2]);
        const mandibleMesh = new THREE.Mesh(
          mandibleGeo,
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.46,
            metalness: 0.04,
            side: THREE.DoubleSide,
            clippingPlanes: [],
          })
        );
        mandibleMesh.castShadow = true;
        mandibleMesh.receiveShadow = true;
        r.nihJawPivot.add(mandibleMesh);

        r.craniumMesh = craniumMesh;
        r.mandibleMesh = mandibleMesh;
        r.craniumData = craniumData;
        r.mandibleData = mandibleData;
        repaintColors(null);
        syncVisibility();
        setLoadState({ loading: false, progress: 100, text: '', error: null });
      })
      .catch((err) => {
        r.nihLoaded = false;
        setLoadState({ loading: false, progress: 0, text: '', error: err?.message || 'โหลด NIH HRCT ไม่สำเร็จ' });
      });
  };

  const syncVisibility = () => {
    const r = sceneRefs.current;
    const p = propsRef.current;
    const planes = p.sagittalCut ? [r.sagittalPlane] : [];

    if (r.cornellRoot) {
      r.cornellRoot.visible = !customModelUrl && p.specimenMode === 'cornell';
      r.cornellMeshes.forEach((mesh) => {
        const { boneId, side } = mesh.userData;
        let vis = true;
        if (p.isolatedBoneId && p.isolatedBoneId !== boneId) vis = false;
        if (p.hideZygomatic && boneId === 'zygomatic') vis = false;
        if (p.sagittalCut && side === 'left') vis = false;
        mesh.visible = vis;
        mesh.material.clippingPlanes = side === 'center' ? planes : [];
      });
    }

    if (r.nihRoot) {
      r.nihRoot.visible = !customModelUrl && p.specimenMode === 'nih';
      if (r.craniumMesh) {
        r.craniumMesh.visible = !p.hideCranium;
        r.craniumMesh.material.clippingPlanes = planes;
      }
      if (r.mandibleMesh) {
        r.mandibleMesh.visible = !p.hideMandible;
        r.mandibleMesh.material.clippingPlanes = planes;
      }
    }
  };

  // 1. Initialize Three.js Scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      32,
      container.clientWidth / container.clientHeight,
      0.08,
      100
    );
    camera.position.set(9.0, 1.35, 3.6);

    const isMobileOrTablet =
      window.innerWidth < 1180 ||
      /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileOrTablet,
      alpha: true,
      powerPreference: isMobileOrTablet ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileOrTablet ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    // Disable heavy dual-pass shadowMap on iPad/mobile (baked 56^3 Cavity AO handles depth with zero GPU crash!)
    renderer.shadowMap.enabled = !isMobileOrTablet;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const onContextLost = (e) => {
      e.preventDefault();
      setLoadState({
        loading: false,
        progress: 0,
        text: '',
        error: 'WebGL GPU เต็มชั่วคราวบนอุปกรณ์นี้ — กดรีเฟรชหน้าเว็บเพื่อโหลดใหม่ครับ',
      });
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.4;
    controls.maxDistance = 17;
    controls.target.set(0, 0.0, 0.0);
    controls.update();

    controls.addEventListener('start', () => {
      sceneRefs.current.isOrbiting = true;
      sceneRefs.current.flyAnim = null;
    });
    controls.addEventListener('end', () => {
      sceneRefs.current.isOrbiting = false;
    });

    // Crisp Medical Studio Lighting (makes deep micro-CT foramina pop!)
    scene.add(new THREE.HemisphereLight('#e2edff', '#241c14', 0.58));

    const keyLight = new THREE.DirectionalLight('#fff5e4', 2.4);
    keyLight.position.set(7.5, 9.5, 6.5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.95);
    fillLight.position.set(-8.0, 2.5, -4.5);
    scene.add(fillLight);

    const ventralLight = new THREE.DirectionalLight('#ead9ba', 0.92);
    ventralLight.position.set(0, -9.0, 2.0);
    scene.add(ventralLight);

    const rimLight = new THREE.DirectionalLight('#bae6fd', 0.72);
    rimLight.position.set(-2.0, 4.5, -9.0);
    scene.add(rimLight);

    const sagittalPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.02);

    const cornellRoot = new THREE.Group();
    cornellRoot.name = 'CornellMicroCTRoot';
    scene.add(cornellRoot);

    const nihRoot = new THREE.Group();
    nihRoot.name = 'NIHHRCTRoot';
    scene.add(nihRoot);

    const nihJawPivot = new THREE.Group();
    nihJawPivot.position.set(...HRCT_TMJ_PIVOT);
    nihRoot.add(nihJawPivot);

    // Veterinary Anatomical Planes
    const planesGroup = new THREE.Group();
    const makePlane = (w, h, color, rot) => {
      const grp = new THREE.Group();
      const geo = new THREE.PlaneGeometry(w, h);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })
      );
      grp.add(mesh, edges);
      grp.rotation.set(...rot);
      grp.visible = false;
      return grp;
    };
    const medianPlane = makePlane(7.6, 4.2, '#fb7185', [0, Math.PI / 2, 0]);
    const transversePlane = makePlane(5.2, 4.2, '#38bdf8', [0, 0, 0]);
    const dorsalPlane = makePlane(5.2, 7.6, '#34d399', [Math.PI / 2, 0, 0]);
    planesGroup.add(medianPlane, transversePlane, dorsalPlane);
    planesGroup.userData = { medianPlane, transversePlane, dorsalPlane };
    scene.add(planesGroup);

    const customGroup = new THREE.Group();
    scene.add(customGroup);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      cornellRoot,
      cornellMeshes: [],
      cornellLoaded: false,
      nihRoot,
      nihJawPivot,
      craniumMesh: null,
      mandibleMesh: null,
      craniumData: null,
      mandibleData: null,
      nihLoaded: false,
      sagittalPlane,
      planesGroup,
      customGroup,
      hoveredId: null,
      flyAnim: null,
      isOrbiting: false,
    };

    // Load initial model
    if (propsRef.current.specimenMode === 'nih') loadNihModel();
    else loadCornellModel();

    // Raycaster for Bone Picking (works on BOTH Cornell 22-piece Micro-CT & NIH HRCT!)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitInfo = (clientX, clientY) => {
      const r = sceneRefs.current;
      const p = propsRef.current;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (p.specimenMode === 'cornell' && r.cornellRoot.visible) {
        const visMeshes = r.cornellMeshes.filter((m) => m.visible);
        const hits = raycaster.intersectObjects(visMeshes, false);
        for (const hit of hits) {
          if (p.sagittalCut && hit.point.x > 0.025) continue;
          return { boneId: hit.object.userData.boneId };
        }
        return null;
      }

      if (p.specimenMode === 'nih' && r.nihRoot.visible) {
        const targets = [];
        if (r.craniumMesh?.visible) targets.push(r.craniumMesh);
        if (r.mandibleMesh?.visible) targets.push(r.mandibleMesh);
        const hits = raycaster.intersectObjects(targets, false);
        for (const hit of hits) {
          if (p.sagittalCut && hit.point.x > 0.025) continue;
          if (hit.object === r.mandibleMesh) {
            const localPt = r.mandibleMesh.worldToLocal(hit.point.clone());
            return {
              boneId: classifyMandiblePoint(
                localPt.x + HRCT_TMJ_PIVOT[0],
                localPt.y + HRCT_TMJ_PIVOT[1],
                localPt.z + HRCT_TMJ_PIVOT[2]
              ),
            };
          }
          return { boneId: classifyCraniumPoint(hit.point.x, hit.point.y, hit.point.z) };
        }
      }
      return null;
    };

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    let lastHoverTs = 0;
    const onPointerMove = (e) => {
      if (sceneRefs.current.isOrbiting) return;
      const now = performance.now();
      if (now - lastHoverTs < 55) return;
      lastHoverTs = now;

      const rect = renderer.domElement.getBoundingClientRect();
      const hit = getHitInfo(e.clientX, e.clientY);
      const boneId = hit?.boneId || null;

      if (boneId !== sceneRefs.current.hoveredId) {
        sceneRefs.current.hoveredId = boneId;
        repaintColors(boneId);
      }
      renderer.domElement.style.cursor = boneId ? 'pointer' : 'grab';
      if (boneId) {
        setHoveredBone(boneId);
        setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        setHoveredBone(null);
      }
    };

    const onPointerUp = (e) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const hit = getHitInfo(e.clientX, e.clientY);
      if (hit?.boneId && propsRef.current.onSelectBone) {
        propsRef.current.onSelectBone(hit.boneId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth, h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 60FPS ANIMATION LOOP
    let animId = 0;
    const worldPos = new THREE.Vector3();
    const projPos = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const xAxis = new THREE.Vector3(1, 0, 0);
    const jawPivotWorld = new THREE.Vector3(...HRCT_TMJ_PIVOT);

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const p = propsRef.current;
      const r = sceneRefs.current;

      if (r.flyAnim) {
        const anim = r.flyAnim;
        anim.progress = Math.min(1, anim.progress + 0.06);
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        camera.position.lerpVectors(anim.startPos, anim.endPos, ease);
        controls.target.lerpVectors(anim.startTarget, anim.endTarget, ease);
        if (anim.progress >= 1) r.flyAnim = null;
      }

      // Smooth Explode on Cornell 22 individual micro-CT bones!
      const exp = p.explodeAmount || 0;
      if (r.cornellMeshes.length) {
        for (let i = 0; i < r.cornellMeshes.length; i++) {
          const m = r.cornellMeshes[i];
          const ev = m.userData.explodeVec;
          m.position.x += (ev.x * exp - m.position.x) * 0.14;
          m.position.y += (ev.y * exp - m.position.y) * 0.14;
          m.position.z += (ev.z * exp - m.position.z) * 0.14;
        }
      }

      // Smooth Jaw Open/Close & Explode on NIH Mandible
      const targetJawRad = THREE.MathUtils.degToRad(p.jawOpenDeg || 0);
      nihJawPivot.rotation.x += (targetJawRad - nihJawPivot.rotation.x) * 0.14;
      const targetJawY = HRCT_TMJ_PIVOT[1] - exp * 1.15;
      nihJawPivot.position.y += (targetJawY - nihJawPivot.position.y) * 0.14;

      controls.update();
      renderer.render(scene, camera);

      // Zero-lag 60fps Pin & Leader Line Sync
      const w = container.clientWidth, h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const items = p.activeItems || [];
      const showAllLines = p.labelMode === 'all_lines';
      const jawAngle = nihJawPivot.rotation.x;
      const jawDropY = nihJawPivot.position.y - HRCT_TMJ_PIVOT[1];
      const activeVisible =
        (p.specimenMode === 'cornell' && r.cornellRoot.visible) ||
        (p.specimenMode === 'nih' && r.nihRoot.visible);

      if (overlayGroupRef.current) {
        overlayGroupRef.current.style.opacity =
          r.isOrbiting && showAllLines ? '0.25' : '1';
      }

      const visibleForLines = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const pinEl = pinElsRef.current.get(item.id);
        const lineEl = lineElsRef.current.get(item.id);
        const lblEl = labelElsRef.current.get(item.id);

        const hiddenByPart =
          p.quizPickMode ||
          !activeVisible ||
          (p.specimenMode === 'cornell' && item.attachedToJaw) ||
          (p.isolatedBoneId && p.isolatedBoneId !== item.boneId) ||
          (item.attachedToJaw && p.hideMandible) ||
          (!item.attachedToJaw && p.hideCranium) ||
          (item.group === 'sagittal' && !p.sagittalCut);

        if (hiddenByPart) {
          if (pinEl) pinEl.style.display = 'none';
          if (lineEl) lineEl.style.display = 'none';
          if (lblEl) lblEl.style.display = 'none';
          continue;
        }

        worldPos.set(...item.pos);
        if (item.attachedToJaw) {
          if (Math.abs(jawAngle) > 0.001) {
            worldPos.sub(jawPivotWorld).applyAxisAngle(xAxis, jawAngle).add(jawPivotWorld);
          }
          worldPos.y += jawDropY;
        }

        outward.copy(worldPos).sub(new THREE.Vector3(0, -0.1, 0)).normalize();
        toCam.copy(camera.position).sub(worldPos).normalize();
        const facing = outward.dot(toCam);
        const isSelected =
          p.selectedForamenId === item.id ||
          p.selectedLandmarkId === item.id ||
          p.hoveredPinId === item.id;

        projPos.copy(worldPos).project(camera);
        if (projPos.z > 1) {
          if (pinEl) pinEl.style.display = 'none';
          if (lineEl) lineEl.style.display = 'none';
          if (lblEl) lblEl.style.display = 'none';
          continue;
        }

        const sx = (projPos.x * 0.5 + 0.5) * w;
        const sy = (-projPos.y * 0.5 + 0.5) * h;
        const alpha = isSelected ? 1 : facing > -0.05 ? 0.96 : facing > -0.35 ? 0.32 : 0.1;

        if (pinEl) {
          pinEl.style.display = 'flex';
          pinEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
          pinEl.style.opacity = String(alpha);
          pinEl.style.pointerEvents = alpha > 0.25 ? 'auto' : 'none';
        }

        if ((showAllLines && facing > -0.05) || isSelected) {
          visibleForLines.push({ item, sx, sy, isSelected });
        } else {
          if (lineEl) lineEl.style.display = 'none';
          if (lblEl) lblEl.style.display = 'none';
        }
      }

      if (visibleForLines.length > 0) {
        const leftList = visibleForLines.filter((v) => v.sx < w * 0.5).sort((a, b) => a.sy - b.sy);
        const rightList = visibleForLines.filter((v) => v.sx >= w * 0.5).sort((a, b) => a.sy - b.sy);

        const placeCol = (list, isLeft) => {
          const minGap = 28, topPad = 86, botPad = h - 96;
          let lastY = topPad - minGap;
          list.forEach(({ item, sx, sy, isSelected }) => {
            const lineEl = lineElsRef.current.get(item.id);
            const lblEl = labelElsRef.current.get(item.id);
            if (!lineEl || !lblEl) return;

            let lx, ly, elbowX;
            if (!showAllLines) {
              const dx = isLeft ? -44 : 44;
              lx = Math.max(190, Math.min(w - 190, sx + dx));
              ly = Math.max(82, Math.min(h - 90, sy - 26));
              elbowX = sx + (isLeft ? -18 : 18);
            } else {
              ly = Math.min(botPad, Math.max(sy, lastY + minGap));
              lastY = ly;
              const colX = isLeft ? Math.max(210, w * 0.22) : Math.min(w - 210, w * 0.78);
              lx = colX;
              elbowX = isLeft ? colX + 18 : colX - 18;
            }

            lineEl.style.display = 'block';
            lineEl.setAttribute(
              'd',
              `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${elbowX.toFixed(1)} ${ly.toFixed(1)} L ${lx.toFixed(1)} ${ly.toFixed(1)}`
            );
            lineEl.setAttribute('stroke', isSelected ? '#ffffff' : item.color);
            lineEl.setAttribute('stroke-width', isSelected ? '1.8' : '1.1');

            lblEl.style.display = 'flex';
            lblEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(${isLeft ? '-100%' : '0%'}, -50%)`;
          });
        };

        placeCol(leftList, true);
        placeCol(rightList, false);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Switch between Cornell 22-bone Micro-CT and NIH HRCT + Mandible
  useEffect(() => {
    if (specimenMode === 'cornell') loadCornellModel();
    else loadNihModel();
    syncVisibility();
  }, [specimenMode]);

  useEffect(() => {
    repaintColors();
  }, [renderMode, selectedBoneId]);

  useEffect(() => {
    syncVisibility();
  }, [sagittalCut, hideCranium, hideMandible, hideZygomatic, isolatedBoneId, customModelUrl]);

  useEffect(() => {
    const { planesGroup } = sceneRefs.current;
    if (!planesGroup) return;
    const { medianPlane, transversePlane, dorsalPlane } = planesGroup.userData;
    medianPlane.visible = Boolean(showPlanes?.median);
    transversePlane.visible = Boolean(showPlanes?.transverse);
    dorsalPlane.visible = Boolean(showPlanes?.dorsal);
  }, [showPlanes]);

  useEffect(() => {
    if (!cameraCommand || !sceneRefs.current.camera) return;
    const { camera, controls } = sceneRefs.current;
    sceneRefs.current.flyAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...cameraCommand.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...cameraCommand.target),
      progress: 0,
    };
  }, [cameraCommand]);

  useEffect(() => {
    const { customGroup } = sceneRefs.current;
    if (!customGroup) return;
    while (customGroup.children.length > 0) customGroup.remove(customGroup.children[0]);
    syncVisibility();
    if (!customModelUrl) return;

    const normalizeAndAdd = (obj) => {
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3(), center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 6.0 / (Math.max(size.x, size.y, size.z) || 1);
      obj.scale.setScalar(scale);
      obj.position.sub(center.multiplyScalar(scale));
      customGroup.add(obj);
    };

    if (customModelUrl.ext === 'stl') {
      new STLLoader().load(customModelUrl.url, (geo) => {
        geo.computeVertexNormals();
        normalizeAndAdd(
          new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#e5d8bf', roughness: 0.48 }))
        );
      });
    } else {
      new GLTFLoader().load(customModelUrl.url, (gltf) => normalizeAndAdd(gltf.scene));
    }
  }, [customModelUrl]);

  const hoveredInfo = hoveredBone ? SKULL_BONES[hoveredBone] : null;

  return (
    <div className="viewer-stage" ref={containerRef}>
      {loadState.loading && (
        <div className="hrct-loading-overlay">
          <div className="hrct-loading-card">
            <div className="hrct-spinner" />
            <div className="hrct-loading-title">
              {loadState.text ||
                (lang === 'en' ? 'Loading 3D Micro-CT Model...' : 'กำลังโหลดโมเดล Micro-CT 3 มิติ...')}
            </div>
            <div className="hrct-progress-bar">
              <div style={{ width: `${Math.max(10, loadState.progress)}%` }} />
            </div>
            <div className="hrct-loading-sub">Cornell University CUHL 9 · 738,202 Triangles</div>
          </div>
        </div>
      )}

      {loadState.error && (
        <div className="hrct-loading-overlay">
          <div className="hrct-loading-card">
            <div className="hrct-loading-title">
              {lang === 'en' ? 'Unable to load 3D model' : 'ไม่สามารถโหลดไฟล์โมเดลได้'}
            </div>
            <div className="hrct-loading-sub">{loadState.error}</div>
          </div>
        </div>
      )}

      {/* ZERO-LAG 60FPS INTERACTIVE PINS & SMART CALLOUT OVERLAY */}
      {!customModelUrl && !quizPickMode && activeItems.length > 0 && (
        <div ref={overlayGroupRef} className="pins-overlay">
          <svg className="callout-svg">
            {activeItems.map((item) => (
              <path
                key={item.id}
                ref={(el) => {
                  if (el) lineElsRef.current.set(item.id, el);
                  else lineElsRef.current.delete(item.id);
                }}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ display: 'none' }}
              />
            ))}
          </svg>

          {activeItems.map((item) => {
            const isSel = selectedForamenId === item.id || selectedLandmarkId === item.id;
            const titleText = lang === 'th' ? item.th : item.en;

            return (
              <React.Fragment key={item.id}>
                <button
                  ref={(el) => {
                    if (el) pinElsRef.current.set(item.id, el);
                    else pinElsRef.current.delete(item.id);
                  }}
                  className={`pin-dot ${item.isForamen ? 'foramen' : ''} ${isSel ? 'selected' : ''}`}
                  style={{ '--pin-color': item.color, display: 'none' }}
                  onMouseEnter={() => setHoveredPinId(item.id)}
                  onMouseLeave={() => setHoveredPinId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.isForamen) onSelectForamen(item);
                    else onSelectLandmark(item);
                  }}
                  title={lang === 'en' ? item.en : lang === 'th' ? item.th : `${item.en} (${item.th})`}
                >
                  <span className="pin-core" />
                </button>

                <div
                  ref={(el) => {
                    if (el) labelElsRef.current.set(item.id, el);
                    else labelElsRef.current.delete(item.id);
                  }}
                  className={`callout-pill ${isSel ? 'selected' : ''}`}
                  style={{ '--pin-color': item.color, display: 'none' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.isForamen) onSelectForamen(item);
                    else onSelectLandmark(item);
                  }}
                >
                  <span className="pill-dot" />
                  <span className="pill-en">{titleText}</span>
                  {lang === 'both' && <span className="pill-th">{item.th}</span>}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {hoveredInfo && !hoveredPinId && !quizPickMode && !loadState.loading && (
        <div
          className="hover-tooltip"
          style={{ left: hoverPos.x + 16, top: hoverPos.y - 10 }}
        >
          <span className="hover-swatch" style={{ backgroundColor: hoveredInfo.color }} />
          <div>
            <div className="hover-en">{lang === 'th' ? hoveredInfo.th : hoveredInfo.en}</div>
            <div className="hover-th">
              {lang === 'both' ? `${hoveredInfo.th} · ` : ''}
              <em>{hoveredInfo.latin}</em>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
