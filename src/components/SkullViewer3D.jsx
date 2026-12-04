import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildVertexBoneAndAOMap } from '../three/hrctSkullClassifier';
import { buildInternalAnatomy } from '../three/internalAnatomyBuilder';
import { buildForamenApertures } from '../three/foramenApertureBuilder';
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

function applyMaxAnisotropy(root, maxAniso) {
  const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      texKeys.forEach((k) => {
        if (mat[k]) {
          mat[k].anisotropy = maxAniso;
          mat[k].needsUpdate = true;
        }
      });
    });
  });
}

function createMedicalBoneMaterial({ hasVertexColors, detailUniform, ghostUniform }) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ede0c9'),
    vertexColors: hasVertexColors,
    roughness: 0.58,
    metalness: 0.03,
    side: THREE.DoubleSide,
    clippingPlanes: [],
  });

  mat.customProgramCacheKey = () => `medical-osteology-v2-${hasVertexColors ? 'vc' : 'novc'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailEnhance = detailUniform;
    shader.uniforms.uGhostMode = ghostUniform;

    shader.fragmentShader =
      `uniform float uDetailEnhance;\nuniform float uGhostMode;\n` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
        float vLum = clamp( dot( vColor.rgb, vec3( 0.3333 ) ), 0.0, 1.0 );
        float aoExp = mix( 1.26, 2.15, uDetailEnhance );
        float sharpenedAO = pow( vLum, aoExp );
        vec3 warmCrevice = mix( vec3( 0.14, 0.10, 0.08 ), vec3( 1.0 ), sharpenedAO );
        diffuseColor.rgb = diffuse * mix( vColor.rgb, warmCrevice, mix( 0.36, 0.88, uDetailEnhance ) );
      #endif`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 dPdx = -dFdx( vViewPosition );
      vec3 dPdy = -dFdy( vViewPosition );
      vec3 dNdx = dFdx( normal );
      vec3 dNdy = dFdy( normal );
      float invLx = 1.0 / max( length( dPdx ), 1e-5 );
      float invLy = 1.0 / max( length( dPdy ), 1e-5 );
      float rawCurv = clamp( ( dot( dNdx, dPdx ) * invLx + dot( dNdy, dPdy ) * invLy ) * 1.15, -1.0, 1.0 );
      float valley = clamp( -rawCurv, 0.0, 1.0 );
      float ridge = clamp( rawCurv, 0.0, 1.0 );

      float valleyStrength = mix( 0.22, 0.68, uDetailEnhance ) * ( 1.0 - uGhostMode );
      float ridgeStrength = mix( 0.09, 0.28, uDetailEnhance ) * ( 1.0 - uGhostMode );

      outgoingLight *= ( 1.0 - valley * valleyStrength );
      outgoingLight += outgoingLight * ( ridge * ridgeStrength );

      if ( uDetailEnhance > 0.01 && uGhostMode < 0.5 ) {
        float fresnel = pow( 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), 3.2 );
        outgoingLight += vec3( 0.88, 0.92, 0.98 ) * fresnel * 0.14 * uDetailEnhance;
      }

      if ( uGhostMode > 0.5 ) {
        float xrayRim = pow( 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.0 );
        outgoingLight = mix( outgoingLight * 0.62, vec3( 0.56, 0.84, 1.0 ), xrayRim * 0.74 );
        diffuseColor.a = clamp( 0.14 + xrayRim * 0.44, 0.14, 0.60 );
      }

      #include <opaque_fragment>`
    );
  };

  return mat;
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
  quizModeActive,
  quizStation,
  ghostMode,
  detailEnhance,
  showInternal,
  lightAngleDeg = 42,
  aoEnabled = false,
  onAutoDisableAo,
}) {
  const containerRef = useRef(null);
  const pinElsRef = useRef(new Map());
  const lineElsRef = useRef(new Map());
  const labelElsRef = useRef(new Map());
  const examPinRef = useRef(null);
  const overlayGroupRef = useRef(null);

  const [hoveredBone, setHoveredBone] = useState(null);
  const [hoveredPinId, setHoveredPinId] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [loadState, setLoadState] = useState({ loading: true, progress: 0, error: null });
  const [pinToast, setPinToast] = useState(null);

  const activeItems = useMemo(() => {
    if (quizModeActive) return [];
    if (labelMode === 'foramina') {
      return SKULL_FORAMINA.map((f, idx) => ({ ...f, isForamen: true, num: idx + 1 }));
    }
    if (labelMode === 'pins' || labelMode === 'all_lines') {
      return SKULL_LANDMARKS.map((l, idx) => ({ ...l, isForamen: false, num: idx + 1 }));
    }
    return [];
  }, [labelMode, quizModeActive]);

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
    quizModeActive,
    quizStation,
    ghostMode,
    detailEnhance,
    showInternal,
    lightAngleDeg,
    aoEnabled,
    onAutoDisableAo,
  };

  const sceneRefs = useRef({
    scene: null,
    camera: null,
    renderer: null,
    composer: null,
    gtaoPass: null,
    controls: null,
    keyLight: null,
    hemiLight: null,
    rimLight: null,
    skullRoot: null,
    jawPivot: null,
    cranialMeshes: [],
    mandibleMesh: null,
    internalAnatomy: null,
    foramenApertures: null,
    sagittalPlane: null,
    planesGroup: null,
    customGroup: null,
    helperMarker: null,
    detailUniform: { value: 0 },
    ghostUniform: { value: 0 },
    hoveredId: null,
    flyAnim: null,
    isOrbiting: false,
    lastLightAngle: -999,
  });

  const repaintColors = (overrideHover = undefined) => {
    const r = sceneRefs.current;
    const p = propsRef.current;
    const hov = overrideHover !== undefined ? overrideHover : r.hoveredId;

    const styleMesh = (mesh, boneId) => {
      const bone = SKULL_BONES[boneId];
      const isQuizTargetBone =
        p.quizModeActive && p.quizStation?.kind === 'bone' && p.quizStation?.boneId === boneId;
      const isSel = !p.quizModeActive && p.selectedBoneId === boneId;
      const isHov = !p.quizModeActive && hov === boneId;

      let baseHex = '#ede0c9';
      if (p.detailEnhance) {
        baseHex = p.renderMode === 'atlas' && !p.quizModeActive && bone ? bone.color : '#f3ead8';
      } else if (p.renderMode === 'atlas' && !p.quizModeActive && bone) {
        baseHex = bone.color;
      }

      mesh.material.color.set(baseHex);
      mesh.material.roughness = p.detailEnhance ? 0.46 : 0.58;
      mesh.material.transparent = Boolean(p.ghostMode);
      mesh.material.depthWrite = !p.ghostMode;
      mesh.material.opacity = p.ghostMode ? 0.28 : 1.0;

      if (isQuizTargetBone) {
        mesh.material.emissive.set('#f59e0b');
        mesh.material.emissiveIntensity = 0.46;
      } else if (isSel) {
        mesh.material.emissive.set('#2563eb');
        mesh.material.emissiveIntensity = 0.32;
      } else if (isHov) {
        mesh.material.emissive.set('#38bdf8');
        mesh.material.emissiveIntensity = 0.18;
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

    if (r.gtaoPass?.normalMaterial) {
      r.gtaoPass.normalMaterial.clippingPlanes = planes;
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

    if (r.internalAnatomy) {
      const showInt =
        !customModelUrl &&
        !p.isolatedBoneId &&
        Boolean(p.showInternal || p.sagittalCut || p.ghostMode);
      r.internalAnatomy.setVisible(showInt);
      r.internalAnatomy.setClippingPlanes(planes);
      if (r.internalAnatomy.jawInternal) {
        r.internalAnatomy.jawInternal.visible = showInt && !p.hideMandible;
      }
    }

    if (r.foramenApertures) {
      r.foramenApertures.sync({
        visible: !customModelUrl && (p.explodeAmount || 0) < 0.06,
        hideCranium: p.hideCranium,
        hideMandible: p.hideMandible,
        hideZygomatic: p.hideZygomatic,
        sagittalCut: p.sagittalCut,
        isolatedBoneId: p.isolatedBoneId,
        ghostMode: p.ghostMode,
        planes,
      });
    }

    if (r.renderer) {
      r.renderer.shadowMap.needsUpdate = true;
    }
  };

  // Initialize Medical-Grade Three.js Scene & Load Unified 23-Bone Canine Skull (100% intact model)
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

    const isTouchMobile =
      window.innerWidth < 768 ||
      (/iPad|iPhone|iPod|Android/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const isLowEndMobile =
      window.innerWidth < 768 && (navigator.hardwareConcurrency || 4) <= 4;

    const dpr = Math.min(window.devicePixelRatio || 1, isTouchMobile ? 1.35 : 1.75);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.09;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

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
    controls.minDistance = 1.35;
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

    // Medical-Grade Raking Light Rig (Low Ambient <= 0.15 + 3-Point Studio Rig)
    const ambientLight = new THREE.AmbientLight('#fffaf2', 0.12);
    scene.add(ambientLight);

    // 1. Subtle Cool Fill Light (Hemisphere) so shaded surfaces remain legible without washing out depth
    const hemiLight = new THREE.HemisphereLight('#d6e8ff', '#16110c', 0.34);
    scene.add(hemiLight);

    // 2. Key Oblique Raking DirectionalLight with On-Demand PCFSoftShadowMap (0ms cost while orbiting!)
    const keyLight = new THREE.DirectionalLight('#fff5e6', 2.75);
    keyLight.position.set(7.2, 5.4, 6.4);
    keyLight.castShadow = true;
    const shadowRes = isLowEndMobile ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1.5;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4.8;
    keyLight.shadow.camera.right = 4.8;
    keyLight.shadow.camera.top = 4.8;
    keyLight.shadow.camera.bottom = -4.8;
    keyLight.shadow.bias = -0.00032;
    keyLight.shadow.normalBias = 0.018;
    keyLight.shadow.radius = 2.0;
    scene.add(keyLight);

    // Subtle ventral bounce for skull-base foramina readability
    const ventralFill = new THREE.DirectionalLight('#e8d8be', 0.28);
    ventralFill.position.set(0, -9.0, 1.5);
    scene.add(ventralFill);

    // 3. Sharp Rim Light behind the skull to separate processes & crests from dark background
    const rimLight = new THREE.DirectionalLight('#bae6fd', 1.18);
    rimLight.position.set(-6.5, 4.2, -7.5);
    scene.add(rimLight);

    const sagittalPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.02);

    const skullRoot = new THREE.Group();
    skullRoot.name = 'UnifiedCanineSkullRoot';
    scene.add(skullRoot);

    const jawPivot = new THREE.Group();
    jawPivot.name = 'UnifiedTMJPivot';
    jawPivot.position.set(...UNIFIED_TMJ_PIVOT);
    skullRoot.add(jawPivot);

    // Pin Placement Helper temporary 3D marker sphere
    const helperMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#22d3ee' })
    );
    helperMarker.visible = false;
    scene.add(helperMarker);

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

    // Post-Processing: EffectComposer + RenderPass + GTAOPass (Screen-Space Crevice AO) + OutputPass
    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const msaaTarget = new THREE.WebGLRenderTarget(
      Math.floor(initW * dpr),
      Math.floor(initH * dpr),
      {
        type: THREE.HalfFloatType,
        samples: isTouchMobile ? 0 : 4,
      }
    );
    const composer = new EffectComposer(renderer, msaaTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(initW, initH);

    const renderPass = new RenderPass(scene, camera);
    renderPass.clearAlpha = 0;
    composer.addPass(renderPass);

    let aoScaleFactor = isLowEndMobile ? 0.5 : isTouchMobile ? 0.75 : 1.0;
    const gtaoPass = new GTAOPass(
      scene,
      camera,
      Math.max(64, Math.floor(initW * dpr * aoScaleFactor)),
      Math.max(64, Math.floor(initH * dpr * aoScaleFactor))
    );
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = 0.88;
    gtaoPass.normalMaterial.side = THREE.DoubleSide;
    gtaoPass.updateGtaoMaterial({
      radius: 0.22,
      distanceExponent: 1.65,
      thickness: 0.65,
      scale: 1.18,
      samples: isTouchMobile ? 8 : 16,
      distanceFallOff: 1.0,
      screenSpaceRadius: false,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 6,
      radiusExponent: 2,
      rings: 2,
      samples: isTouchMobile ? 8 : 16,
    });

    // Exclude translucent reference planes & helper sphere from GTAO normal/depth pass
    const origOverrideVis = gtaoPass.overrideVisibility.bind(gtaoPass);
    gtaoPass.overrideVisibility = () => {
      origOverrideVis();
      planesGroup.visible = false;
      helperMarker.visible = false;
    };
    composer.addPass(gtaoPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const detailUniform = { value: propsRef.current.detailEnhance ? 1.0 : 0.0 };
    const ghostUniform = { value: propsRef.current.ghostMode ? 1.0 : 0.0 };

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      composer,
      gtaoPass,
      controls,
      keyLight,
      hemiLight,
      rimLight,
      skullRoot,
      jawPivot,
      cranialMeshes: [],
      mandibleMesh: null,
      sagittalPlane,
      planesGroup,
      customGroup,
      helperMarker,
      detailUniform,
      ghostUniform,
      hoveredId: null,
      flyAnim: null,
      isOrbiting: false,
    };

    // Load BOTH 22-bone Cornell Micro-CT Cranium AND Aligned Articulated Mandible (Intact!)
    let disposed = false;
    let pGlb = 0,
      pJaw = 0;
    const updProg = () => {
      if (!disposed) {
        setLoadState((prev) => ({ ...prev, progress: Math.round(pGlb * 78 + pJaw * 22) }));
      }
    };

    const loadGlb = new Promise((res, rej) => {
      new GLTFLoader().load(
        `${import.meta.env.BASE_URL}models/cornell_dog_skull.glb`,
        res,
        (x) => {
          if (x.total) {
            pGlb = x.loaded / x.total;
            updProg();
          }
        },
        rej
      );
    });

    const loadJaw = new Promise((res, rej) => {
      new STLLoader().load(
        `${import.meta.env.BASE_URL}models/mandible_aligned.stl`,
        res,
        (x) => {
          if (x.total) {
            pJaw = x.loaded / x.total;
            updProg();
          }
        },
        rej
      );
    });

    Promise.all([loadGlb, loadJaw])
      .then(([gltf, mandibleGeo]) => {
        if (disposed) return;

        applyMaxAnisotropy(gltf.scene, maxAniso);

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
                  (side === 'left' ? 1 : side === 'right' ? -1 : 0) *
                    Math.max(0.45, Math.abs(bone.explodeVec[0])) +
                    (side === 'center' ? bone.explodeVec[0] : 0),
                  bone.explodeVec[1],
                  bone.explodeVec[2]
                )
              : center.clone().normalize().multiplyScalar(0.85);

            child.material = createMedicalBoneMaterial({
              hasVertexColors: Boolean(child.geometry.attributes.color),
              detailUniform,
              ghostUniform,
            });
            child.castShadow = true;
            child.receiveShadow = true;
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
        mandibleGeo.translate(
          -UNIFIED_TMJ_PIVOT[0],
          -UNIFIED_TMJ_PIVOT[1],
          -UNIFIED_TMJ_PIVOT[2]
        );

        const mandibleMesh = new THREE.Mesh(
          mandibleGeo,
          createMedicalBoneMaterial({
            hasVertexColors: true,
            detailUniform,
            ghostUniform,
          })
        );
        mandibleMesh.castShadow = true;
        mandibleMesh.receiveShadow = true;
        mandibleMesh.userData = { boneId: 'mandible', side: 'center' };
        jawPivot.add(mandibleMesh);

        // 3. Mount Sculpted Internal Cranial, Nasal Conchae, Brain & Nerve Tracts
        const internalAnatomy = buildInternalAnatomy(UNIFIED_TMJ_PIVOT);
        skullRoot.add(internalAnatomy.craniumInternal);
        jawPivot.add(internalAnatomy.jawInternal);

        // 4. Mount Surface-Snapped 3D Anatomical Foramen Depth Apertures
        skullRoot.updateMatrixWorld(true);
        const foramenApertures = buildForamenApertures({
          cranialMeshes,
          mandibleMesh,
          jawPivotOffset: UNIFIED_TMJ_PIVOT,
        });
        skullRoot.add(foramenApertures.craniumGroup);
        jawPivot.add(foramenApertures.jawGroup);

        sceneRefs.current.cranialMeshes = cranialMeshes;
        sceneRefs.current.mandibleMesh = mandibleMesh;
        sceneRefs.current.internalAnatomy = internalAnatomy;
        sceneRefs.current.foramenApertures = foramenApertures;
        repaintColors(null);
        syncVisibility();
        renderer.shadowMap.needsUpdate = true;
        setLoadState({ loading: false, progress: 100, error: null });
      })
      .catch((err) => {
        if (!disposed) {
          setLoadState({
            loading: false,
            progress: 0,
            error: err?.message || 'Failed to load 3D skull model',
          });
        }
      });

    // Raycaster across all 23 unified bones (with Shift+Click Pin Placement Helper!)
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
        return {
          boneId: hit.object.userData.boneId,
          point: hit.point.clone(),
          object: hit.object,
        };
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
      renderer.domElement.style.cursor = e.shiftKey
        ? 'crosshair'
        : boneId
          ? 'pointer'
          : 'grab';
      if (boneId && !propsRef.current.quizModeActive) {
        setHoveredBone(boneId);
        setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        setHoveredBone(null);
      }
    };

    let toastTimer = null;
    const onPointerUp = (e) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const hit = getHitInfo(e.clientX, e.clientY);
      if (!hit) return;

      // PIN PLACEMENT HELPER: Shift + Click logs exact canonical (x, y, z) to console!
      if (e.shiftKey) {
        const canonical = hit.point.clone();
        if (hit.boneId === 'mandible') {
          const jawDropY = jawPivot.position.y - UNIFIED_TMJ_PIVOT[1];
          canonical.y -= jawDropY;
          const jawAngle = jawPivot.rotation.x;
          if (Math.abs(jawAngle) > 0.0005) {
            const pv = new THREE.Vector3(...UNIFIED_TMJ_PIVOT);
            canonical.sub(pv).applyAxisAngle(new THREE.Vector3(1, 0, 0), -jawAngle).add(pv);
          }
        } else if (hit.object?.position) {
          canonical.sub(hit.object.position);
        }

        const rx = Number(canonical.x.toFixed(3));
        const ry = Number(canonical.y.toFixed(3));
        const rz = Number(canonical.z.toFixed(3));
        const camPos = [
          Number(camera.position.x.toFixed(2)),
          Number(camera.position.y.toFixed(2)),
          Number(camera.position.z.toFixed(2)),
        ];
        const camTgt = [
          Number(controls.target.x.toFixed(2)),
          Number(controls.target.y.toFixed(2)),
          Number(controls.target.z.toFixed(2)),
        ];

        helperMarker.position.copy(hit.point);
        helperMarker.visible = true;

        console.log(
          `%c[VetAtlas Pin Placement Helper]%c boneId: "${hit.boneId}" → pos: [${rx}, ${ry}, ${rz}]`,
          'background:#0284c7;color:#fff;padding:2px 6px;border-radius:4px;font-weight:700;',
          'color:#38bdf8;font-weight:600;',
          {
            boneId: hit.boneId,
            pos: [rx, ry, rz],
            attachedToJaw: hit.boneId === 'mandible',
            cameraView: { pos: camPos, target: camTgt },
          }
        );

        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(`[${rx}, ${ry}, ${rz}]`).catch(() => {});
        }

        setPinToast({ boneId: hit.boneId, coords: `[${rx}, ${ry}, ${rz}]` });
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          setPinToast(null);
          helperMarker.visible = false;
        }, 5500);
        return;
      }

      if (hit.boneId && propsRef.current.onSelectBone) {
        propsRef.current.onSelectBone(hit.boneId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth,
        h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      gtaoPass.setSize(
        Math.max(64, Math.floor(w * dpr * aoScaleFactor)),
        Math.max(64, Math.floor(h * dpr * aoScaleFactor))
      );
    });
    resizeObserver.observe(container);

    // 60FPS ANIMATION LOOP + DYNAMIC RAKING LIGHT + AUTO-FPS SSAO GUARD
    let animId = 0;
    const worldPos = new THREE.Vector3();
    const projPos = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const xAxis = new THREE.Vector3(1, 0, 0);
    const jawPivotWorld = new THREE.Vector3(...UNIFIED_TMJ_PIVOT);

    let fpsFrames = 0;
    let fpsStart = performance.now();
    let perfStep = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const p = propsRef.current;
      const r = sceneRefs.current;

      if (r.flyAnim) {
        const anim = r.flyAnim;
        anim.progress = Math.min(1, anim.progress + 0.065);
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        camera.position.lerpVectors(anim.startPos, anim.endPos, ease);
        controls.target.lerpVectors(anim.startTarget, anim.endTarget, ease);
        if (anim.progress >= 1) r.flyAnim = null;
      }

      // Smooth Explode on all 22 cranial bones + drop mandible
      let geoMoved = false;
      const exp = p.explodeAmount || 0;
      for (let i = 0; i < r.cranialMeshes.length; i++) {
        const m = r.cranialMeshes[i];
        const ev = m.userData.explodeVec;
        const dx = ev.x * exp - m.position.x;
        const dy = ev.y * exp - m.position.y;
        const dz = ev.z * exp - m.position.z;
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.002) geoMoved = true;
        m.position.x += dx * 0.14;
        m.position.y += dy * 0.14;
        m.position.z += dz * 0.14;
      }

      // Smooth Jaw Open/Close around unified TMJ pivot
      const targetJawRad = THREE.MathUtils.degToRad(p.jawOpenDeg || 0);
      if (Math.abs(targetJawRad - jawPivot.rotation.x) > 0.002) geoMoved = true;
      jawPivot.rotation.x += (targetJawRad - jawPivot.rotation.x) * 0.14;
      const targetJawY = UNIFIED_TMJ_PIVOT[1] - exp * 1.15;
      if (Math.abs(targetJawY - jawPivot.position.y) > 0.002) geoMoved = true;
      jawPivot.position.y += (targetJawY - jawPivot.position.y) * 0.14;

      // Dynamic Raking Key Light & Rim Light rotation + Detail Enhance modulation
      const targetDetail = p.detailEnhance ? 1.0 : 0.0;
      r.detailUniform.value += (targetDetail - r.detailUniform.value) * 0.18;
      r.ghostUniform.value = p.ghostMode ? 1.0 : 0.0;

      const curLightAngle = p.lightAngleDeg ?? 42;
      if (curLightAngle !== r.lastLightAngle) {
        r.lastLightAngle = curLightAngle;
        const lightRad = THREE.MathUtils.degToRad(curLightAngle);
        keyLight.position.set(Math.cos(lightRad) * 9.6, 5.4, Math.sin(lightRad) * 9.6);
        rimLight.position.set(
          Math.cos(lightRad + Math.PI * 0.85) * 9.5,
          4.2,
          Math.sin(lightRad + Math.PI * 0.85) * 9.5
        );
        renderer.shadowMap.needsUpdate = true;
      } else if (geoMoved) {
        renderer.shadowMap.needsUpdate = true;
      }

      keyLight.intensity = p.detailEnhance ? 3.25 : 2.75;
      hemiLight.intensity = p.detailEnhance ? 0.22 : 0.34;
      rimLight.intensity = p.detailEnhance ? 1.48 : 1.18;

      controls.update();

      const w = container.clientWidth,
        h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const usePostAO = Boolean(p.aoEnabled && !p.ghostMode);
      if (usePostAO) {
        gtaoPass.blendIntensity = p.detailEnhance ? 1.0 : 0.88;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Rolling FPS Monitor for smooth low-end mobile performance
      if (usePostAO && !document.hidden && r.cranialMeshes.length > 0) {
        fpsFrames++;
        const now = performance.now();
        const elapsed = now - fpsStart;
        if (elapsed >= 2200) {
          const avgFps = (fpsFrames * 1000) / elapsed;
          fpsFrames = 0;
          fpsStart = now;
          if (avgFps < 24 && perfStep === 0) {
            perfStep = 1;
            aoScaleFactor = 0.5;
            gtaoPass.setSize(
              Math.max(64, Math.floor(w * dpr * aoScaleFactor)),
              Math.max(64, Math.floor(h * dpr * aoScaleFactor))
            );
          } else if (avgFps < 19 && perfStep === 1 && isTouchMobile) {
            perfStep = 2;
            p.onAutoDisableAo?.();
          }
        }
      }

      const jawAngle = jawPivot.rotation.x;
      const jawDropY = jawPivot.position.y - UNIFIED_TMJ_PIVOT[1];

      // Bell-Ringer Quiz Unlabeled "?" Target Pin Projection
      if (examPinRef.current) {
        const st = p.quizModeActive ? p.quizStation : null;
        if (st && st.pos && st.kind !== 'bone') {
          worldPos.set(...st.pos);
          if (st.attachedToJaw) {
            if (Math.abs(jawAngle) > 0.001) {
              worldPos.sub(jawPivotWorld).applyAxisAngle(xAxis, jawAngle).add(jawPivotWorld);
            }
            worldPos.y += jawDropY;
          }
          projPos.copy(worldPos).project(camera);
          if (projPos.z <= 1) {
            const ex = (projPos.x * 0.5 + 0.5) * w;
            const ey = (-projPos.y * 0.5 + 0.5) * h;
            examPinRef.current.style.display = 'flex';
            examPinRef.current.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0)`;
          } else {
            examPinRef.current.style.display = 'none';
          }
        } else {
          examPinRef.current.style.display = 'none';
        }
      }

      // Zero-lag 60fps Pin & Leader Line Sync
      const items = p.activeItems || [];
      const showAllLines = p.labelMode === 'all_lines';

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
          p.quizModeActive ||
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
        const alpha = isSelected
          ? 1
          : p.ghostMode
            ? 0.94
            : facing > -0.05
              ? 0.96
              : facing > -0.35
                ? 0.32
                : 0.1;

        if (pinEl) {
          pinEl.style.display = 'flex';
          pinEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
          pinEl.style.opacity = String(alpha);
          pinEl.style.pointerEvents = alpha > 0.25 ? 'auto' : 'none';
        }

        if ((showAllLines && (facing > 0.02 || p.ghostMode)) || isSelected) {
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
      if (toastTimer) clearTimeout(toastTimer);
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      sceneRefs.current.internalAnatomy?.dispose();
      sceneRefs.current.foramenApertures?.dispose();
      gtaoPass.dispose();
      outputPass.dispose();
      msaaTarget.dispose();
      composer.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    repaintColors();
  }, [renderMode, selectedBoneId, ghostMode, detailEnhance, quizModeActive, quizStation]);

  useEffect(() => {
    syncVisibility();
  }, [
    sagittalCut,
    hideCranium,
    hideMandible,
    hideZygomatic,
    isolatedBoneId,
    customModelUrl,
    showInternal,
    ghostMode,
    explodeAmount,
  ]);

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
    const { customGroup, renderer } = sceneRefs.current;
    if (!customGroup) return;
    while (customGroup.children.length > 0) customGroup.remove(customGroup.children[0]);
    syncVisibility();
    if (!customModelUrl) return;

    const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    const normalizeAndAdd = (obj) => {
      applyMaxAnisotropy(obj, maxAniso);
      obj.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
          if (c.material) c.material.side = THREE.DoubleSide;
        }
      });
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3(),
        center = new THREE.Vector3();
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
          new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({
              color: '#ede0c9',
              roughness: 0.56,
              metalness: 0.03,
              side: THREE.DoubleSide,
            })
          )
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
            <div className="hrct-loading-sub">
              Cornell Micro-CT (22 Cranial Bones) + Articulated Mandible
            </div>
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

      {/* BELL-RINGER EXAM UNLABELED TARGET BEACON */}
      <div
        ref={examPinRef}
        className="exam-target-pin"
        style={{ display: 'none' }}
        aria-hidden="true"
      >
        <span className="exam-target-ring" />
        <span className="exam-target-q">?</span>
      </div>

      {/* SHIFT + CLICK PIN PLACEMENT HELPER TOAST */}
      {pinToast && (
        <div className="pin-helper-toast">
          <span className="pin-toast-badge">PIN HELPER</span>
          <span>
            <strong>{pinToast.boneId}</strong> → <code>pos: {pinToast.coords}</code>
          </span>
          <span className="pin-toast-sub">
            {lang === 'en' ? '(Logged to Console & Copied)' : '(คัดลอก & แสดงใน Console แล้ว)'}
          </span>
        </div>
      )}

      {!customModelUrl && !quizModeActive && activeItems.length > 0 && (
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
                  title={
                    lang === 'en' ? item.en : lang === 'th' ? item.th : `${item.en} (${item.th})`
                  }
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
                  title={
                    lang === 'en' ? item.en : lang === 'th' ? item.th : `${item.en} · ${item.th}`
                  }
                >
                  <span className="pill-dot" />
                  <span className="pill-en">{titleText}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {hoveredInfo && !hoveredPinId && !quizModeActive && !loadState.loading && (
        <div className="hover-tooltip" style={{ left: hoverPos.x + 16, top: hoverPos.y - 10 }}>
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
