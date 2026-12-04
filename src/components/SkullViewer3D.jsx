import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { buildVertexBoneAndAOMap } from '../three/hrctSkullClassifier';
import { SKULL_BONES, SKULL_FORAMINA, SKULL_LANDMARKS } from '../data/canineSkullData';

const UNIFIED_TMJ_PIVOT = [0, -0.34, -1.30];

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
  const [loadState, setLoadState] = useState({ loading: true, progress: 0, error: null });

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
    skullRoot: null,
    jawPivot: null,
    cranialMeshes: [],
    mandibleMesh: null,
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

    const styleMesh = (mesh, boneId) => {
      const bone = SKULL_BONES[boneId];
      const isSel = p.selectedBoneId === boneId;
      const isHov = hov === boneId;
      const baseColor =
        p.renderMode === 'atlas' && bone
          ? new THREE.Color(bone.color)
          : new THREE.Color('#efe2c8');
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
    };

    r.cranialMeshes.forEach((m) => styleMesh(m, m.userData.boneId));
    if (r.mandibleMesh) styleMesh(r.mandibleMesh, 'mandible');
  };

  const syncVisibility = () => {
    const r = sceneRefs.current;
    const p = propsRef.current;
    const planes = p.sagittalCut ? [r.sagittalPlane] : [];

    if (r.skullRoot) {
      r.skullRoot.visible = !customModelUrl;
    }

    r.cranialMeshes.forEach((mesh) => {
      const { boneId, side } = mesh.userData;
      let vis = !p.hideCranium;
      if (p.isolatedBoneId && p.isolatedBoneId !== boneId) vis = false;
      if (p.hideZygomatic && boneId === 'zygomatic') vis = false;
      if (p.sagittalCut && side === 'left') vis = false;
      mesh.visible = vis;
      mesh.material.clippingPlanes = side === 'center' ? planes : [];
    });

    if (r.mandibleMesh) {
      let mVis = !p.hideMandible;
      if (p.isolatedBoneId && p.isolatedBoneId !== 'mandible') mVis = false;
      r.mandibleMesh.visible = mVis;
      r.mandibleMesh.material.clippingPlanes = planes;
    }
  };

  // 1. Initialize Three.js Studio Scene & Load Unified 23-Bone Canine Skull (22 Cranial + Articulated Mandible)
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
    camera.position.set(10.0, 1.3, 4.1);

    const isMobileOrTablet =
      window.innerWidth < 1180 ||
      (/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileOrTablet,
      alpha: true,
      powerPreference: isMobileOrTablet ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileOrTablet ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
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
        error:
          propsRef.current.lang === 'en'
            ? 'WebGL context paused on this device — please refresh the page.'
            : 'หน่วยความจำ WebGL เต็มชั่วคราวบนอุปกรณ์นี้ กรุณารีเฟรชหน้าเว็บ',
      });
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.5;
    controls.maxDistance = 18;
    controls.target.set(0, -0.05, 0.2);
    controls.update();

    controls.addEventListener('start', () => {
      sceneRefs.current.isOrbiting = true;
      sceneRefs.current.flyAnim = null;
    });
    controls.addEventListener('end', () => {
      sceneRefs.current.isOrbiting = false;
    });

    // Medical Studio 4-Point Lighting
    scene.add(new THREE.HemisphereLight('#e2edff', '#241c14', 0.6));

    const keyLight = new THREE.DirectionalLight('#fff5e4', 2.4);
    keyLight.position.set(7.5, 9.5, 6.5);
    keyLight.castShadow = !isMobileOrTablet;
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

    const skullRoot = new THREE.Group();
    skullRoot.name = 'UnifiedCanineSkullRoot';
    scene.add(skullRoot);

    const jawPivot = new THREE.Group();
    jawPivot.name = 'UnifiedTMJPivot';
    jawPivot.position.set(...UNIFIED_TMJ_PIVOT);
    skullRoot.add(jawPivot);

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
    const medianPlane = makePlane(8.2, 4.4, '#fb7185', [0, Math.PI / 2, 0]);
    const transversePlane = makePlane(5.2, 4.4, '#38bdf8', [0, 0, 0]);
    const dorsalPlane = makePlane(5.2, 8.2, '#34d399', [Math.PI / 2, 0, 0]);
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
      skullRoot,
      jawPivot,
      cranialMeshes: [],
      mandibleMesh: null,
      sagittalPlane,
      planesGroup,
      customGroup,
      hoveredId: null,
      flyAnim: null,
      isOrbiting: false,
    };

    // Load BOTH 22-bone Cornell Micro-CT Cranium AND Aligned Articulated Mandible together!
    let disposed = false;
    let pGlb = 0, pJaw = 0;
    const updProg = () => {
      if (!disposed) {
        setLoadState((prev) => ({ ...prev, progress: Math.round(pGlb * 78 + pJaw * 22) }));
      }
    };

    const loadGlb = new Promise((res, rej) => {
      new GLTFLoader().load(
        `${import.meta.env.BASE_URL}models/cornell_dog_skull.glb`,
        res,
        (x) => { if (x.total) { pGlb = x.loaded / x.total; updProg(); } },
        rej
      );
    });

    const loadJaw = new Promise((res, rej) => {
      new STLLoader().load(
        `${import.meta.env.BASE_URL}models/mandible_aligned.stl`,
        res,
        (x) => { if (x.total) { pJaw = x.loaded / x.total; updProg(); } },
        rej
      );
    });

    Promise.all([loadGlb, loadJaw])
      .then(([gltf, mandibleGeo]) => {
        if (disposed) return;

        // 1. Mount all 22 segmented micro-CT cranial bones
        const cranialMeshes = [];
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            const { boneId, side } = mapCornellNodeName(child.name);
            const bone = SKULL_BONES[boneId];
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
            child.castShadow = !isMobileOrTablet;
            child.receiveShadow = !isMobileOrTablet;
            child.userData = { boneId, side, explodeVec };
            cranialMeshes.push(child);
          }
        });
        skullRoot.add(gltf.scene);

        // 2. Mount aligned articulated Mandible with matching Cavity AO at exact TMJ pivot!
        mandibleGeo.computeVertexNormals();
        const { aoValues } = buildVertexBoneAndAOMap(mandibleGeo, true);
        const colArr = mandibleGeo.attributes.color.array;
        for (let i = 0; i < aoValues.length; i++) {
          const ao = aoValues[i];
          const o = i * 3;
          colArr[o] = Math.min(1, ao * 1.02);
          colArr[o + 1] = Math.min(1, ao * 0.99);
          colArr[o + 2] = Math.min(1, ao * 0.94);
        }
        mandibleGeo.attributes.color.needsUpdate = true;
        mandibleGeo.translate(-UNIFIED_TMJ_PIVOT[0], -UNIFIED_TMJ_PIVOT[1], -UNIFIED_TMJ_PIVOT[2]);

        const mandibleMesh = new THREE.Mesh(
          mandibleGeo,
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#efe2c8'),
            vertexColors: true,
            roughness: 0.44,
            metalness: 0.04,
            side: THREE.DoubleSide,
            clippingPlanes: [],
          })
        );
        mandibleMesh.castShadow = !isMobileOrTablet;
        mandibleMesh.receiveShadow = !isMobileOrTablet;
        mandibleMesh.userData = { boneId: 'mandible', side: 'center' };
        jawPivot.add(mandibleMesh);

        sceneRefs.current.cranialMeshes = cranialMeshes;
        sceneRefs.current.mandibleMesh = mandibleMesh;
        repaintColors(null);
        syncVisibility();
        setLoadState({ loading: false, progress: 100, error: null });
      })
      .catch((err) => {
        if (!disposed) {
          setLoadState({ loading: false, progress: 0, error: err?.message || 'Failed to load 3D skull model' });
        }
      });

    // Raycaster across all 23 unified bones (22 cranial + mandible)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitInfo = (clientX, clientY) => {
      const r = sceneRefs.current;
      const p = propsRef.current;
      if (!r.skullRoot.visible) return null;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const targets = r.cranialMeshes.filter((m) => m.visible);
      if (r.mandibleMesh?.visible) targets.push(r.mandibleMesh);

      const hits = raycaster.intersectObjects(targets, false);
      for (const hit of hits) {
        if (p.sagittalCut && hit.point.x > 0.025) continue;
        return { boneId: hit.object.userData.boneId };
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
    const jawPivotWorld = new THREE.Vector3(...UNIFIED_TMJ_PIVOT);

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

      // Smooth Explode on all 22 cranial bones + drop mandible
      const exp = p.explodeAmount || 0;
      for (let i = 0; i < r.cranialMeshes.length; i++) {
        const m = r.cranialMeshes[i];
        const ev = m.userData.explodeVec;
        m.position.x += (ev.x * exp - m.position.x) * 0.14;
        m.position.y += (ev.y * exp - m.position.y) * 0.14;
        m.position.z += (ev.z * exp - m.position.z) * 0.14;
      }

      // Smooth Jaw Open/Close around unified TMJ pivot
      const targetJawRad = THREE.MathUtils.degToRad(p.jawOpenDeg || 0);
      jawPivot.rotation.x += (targetJawRad - jawPivot.rotation.x) * 0.14;
      const targetJawY = UNIFIED_TMJ_PIVOT[1] - exp * 1.15;
      jawPivot.position.y += (targetJawY - jawPivot.position.y) * 0.14;

      controls.update();
      renderer.render(scene, camera);

      // Zero-lag 60fps Pin & Leader Line Sync
      const w = container.clientWidth, h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const items = p.activeItems || [];
      const showAllLines = p.labelMode === 'all_lines';
      const jawAngle = jawPivot.rotation.x;
      const jawDropY = jawPivot.position.y - UNIFIED_TMJ_PIVOT[1];

      if (overlayGroupRef.current) {
        overlayGroupRef.current.style.opacity = r.isOrbiting && showAllLines ? '0.25' : '1';
      }

      const visibleForLines = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const pinEl = pinElsRef.current.get(item.id);
        const lineEl = lineElsRef.current.get(item.id);
        const lblEl = labelElsRef.current.get(item.id);

        const hiddenByPart =
          p.quizPickMode ||
          !r.skullRoot.visible ||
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

        if ((showAllLines && facing > 0.02) || isSelected) {
          visibleForLines.push({ item, sx, sy, isSelected, facing });
        } else {
          if (lineEl) lineEl.style.display = 'none';
          if (lblEl) lblEl.style.display = 'none';
        }
      }

      if (visibleForLines.length > 0) {
        const hasFocus = Boolean(p.hoveredPinId || p.selectedForamenId || p.selectedLandmarkId);
        const edgePad = 14;
        const maxPillW = w < 680 ? 136 : Math.min(198, Math.floor(w * 0.22));
        const topPad = 82;
        const botPad = Math.max(topPad + 90, h - 148);
        const minGap = 34;
        const maxPerSide = Math.min(7, Math.max(3, Math.floor((botPad - topPad) / minGap) + 1));

        const selectCleanSubset = (list) => {
          if (!showAllLines || list.length <= maxPerSide) return list;
          const kept = new Set();
          list.forEach((entry) => {
            if (entry.isSelected) kept.add(entry.item.id);
          });
          // Pick evenly spaced items by screen Y so lines span cleanly without crowding
          const remainingSlots = Math.max(0, maxPerSide - kept.size);
          if (remainingSlots > 0) {
            const candidates = list.filter((e) => !kept.has(e.item.id));
            const step = candidates.length / remainingSlots;
            for (let k = 0; k < remainingSlots; k++) {
              const idx = Math.min(candidates.length - 1, Math.floor((k + 0.5) * step));
              kept.add(candidates[idx].item.id);
            }
          }
          const result = [];
          for (let i = 0; i < list.length; i++) {
            const entry = list[i];
            if (kept.has(entry.item.id)) {
              result.push(entry);
            } else {
              const lineEl = lineElsRef.current.get(entry.item.id);
              const lblEl = labelElsRef.current.get(entry.item.id);
              if (lineEl) lineEl.style.display = 'none';
              if (lblEl) lblEl.style.display = 'none';
            }
          }
          return result;
        };

        const leftList = selectCleanSubset(
          visibleForLines.filter((v) => v.sx < w * 0.5).sort((a, b) => a.sy - b.sy)
        );
        const rightList = selectCleanSubset(
          visibleForLines.filter((v) => v.sx >= w * 0.5).sort((a, b) => a.sy - b.sy)
        );

        const placeCol = (list, isLeft) => {
          if (list.length === 0) return;

          // Two-pass vertical relaxation so pills never overlap or stack at bottom
          const ys = list.map((v) => Math.max(topPad, Math.min(botPad, v.sy)));
          for (let i = 1; i < ys.length; i++) {
            if (ys[i] < ys[i - 1] + minGap) ys[i] = ys[i - 1] + minGap;
          }
          if (ys[ys.length - 1] > botPad) {
            ys[ys.length - 1] = botPad;
            for (let i = ys.length - 2; i >= 0; i--) {
              if (ys[i] > ys[i + 1] - minGap) ys[i] = ys[i + 1] - minGap;
            }
          }

          const colX = isLeft ? edgePad + maxPillW : w - edgePad - maxPillW;

          list.forEach(({ item, sx, sy, isSelected }, idx) => {
            const lineEl = lineElsRef.current.get(item.id);
            const lblEl = labelElsRef.current.get(item.id);
            if (!lineEl || !lblEl) return;

            let lx, ly, pathD;
            if (!showAllLines) {
              const dx = isLeft ? -46 : 46;
              lx = isLeft
                ? Math.max(edgePad + maxPillW, Math.min(w * 0.48, sx + dx))
                : Math.min(w - edgePad - maxPillW, Math.max(w * 0.52, sx + dx));
              ly = Math.max(topPad, Math.min(botPad, sy - 26));
              const elbowX = sx + (isLeft ? -16 : 16);
              pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${elbowX.toFixed(1)} ${ly.toFixed(1)} L ${lx.toFixed(1)} ${ly.toFixed(1)}`;
            } else {
              ly = Math.max(topPad, Math.min(botPad, ys[idx]));
              lx = colX;
              // Clean non-backtracking elbow
              const elbowX = isLeft
                ? Math.max(colX + 6, Math.min(sx - 10, colX + 26))
                : Math.min(colX - 6, Math.max(sx + 10, colX - 26));
              const straight = isLeft ? sx <= colX + 12 : sx >= colX - 12;
              pathD = straight
                ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${lx.toFixed(1)} ${ly.toFixed(1)}`
                : `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${elbowX.toFixed(1)} ${ly.toFixed(1)} L ${lx.toFixed(1)} ${ly.toFixed(1)}`;
            }

            const dimmed = showAllLines && hasFocus && !isSelected;

            lineEl.style.display = 'block';
            lineEl.setAttribute('d', pathD);
            lineEl.setAttribute('stroke', isSelected ? '#ffffff' : item.color);
            lineEl.setAttribute('stroke-width', isSelected ? '2' : '1.15');
            lineEl.style.opacity = dimmed ? '0.14' : isSelected ? '1' : '0.68';

            lblEl.style.display = 'flex';
            lblEl.style.maxWidth = `${maxPillW}px`;
            lblEl.style.opacity = dimmed ? '0.24' : '1';
            lblEl.style.zIndex = isSelected ? '24' : '12';
            lblEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(${isLeft ? '-100%' : '0%'}, -50%)`;
          });
        };

        placeCol(leftList, true);
        placeCol(rightList, false);
      }
    };

    animate();

    return () => {
      disposed = true;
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
              {lang === 'en'
                ? 'Loading 23-Bone Articulated Canine Skull...'
                : 'กำลังโหลดโมเดลกะโหลกสุนัขแยก 23 ชิ้นพร้อมขากรรไกร...'}
            </div>
            <div className="hrct-progress-bar">
              <div style={{ width: `${Math.max(10, loadState.progress)}%` }} />
            </div>
            <div className="hrct-loading-sub">Cornell Micro-CT (22 Cranial Bones) + Articulated Mandible</div>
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
                  onMouseEnter={() => setHoveredPinId(item.id)}
                  onMouseLeave={() => setHoveredPinId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.isForamen) onSelectForamen(item);
                    else onSelectLandmark(item);
                  }}
                  title={lang === 'en' ? item.en : lang === 'th' ? item.th : `${item.en} · ${item.th}`}
                >
                  <span className="pill-dot" />
                  <span className="pill-en">{titleText}</span>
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
