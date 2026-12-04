import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Eye,
  EyeOff,
  Sparkles,
  GraduationCap,
  BookOpen,
  RotateCcw,
  Upload,
  Crosshair,
  Scissors,
  Stethoscope,
  Bone,
  CircleDot,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Compass,
  Brain,
  CheckCircle2,
  BookMarked,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import SkullViewer3D from './components/SkullViewer3D';
import QuizPanel from './components/QuizPanel';
import VetAiTutor from './components/VetAiTutor';
import TextbookAtlasPanel from './components/TextbookAtlasPanel';
import {
  SKULL_BONES,
  SKULL_REGIONS,
  SKULL_LANDMARKS,
  SKULL_FORAMINA,
  CAMERA_PRESETS,
  QUIZ_QUESTIONS,
} from './data/canineSkullData';
import { getUiText } from './data/uiStrings';

const FORAMEN_GROUPS = [
  { id: 'facial', en: 'Facial & Mandibular', th: 'บริเวณใบหน้าและขากรรไกรล่าง' },
  { id: 'palatal', en: 'Hard Palate (Ventral)', th: 'เพดานปากแข็ง (ด้าน Ventral)' },
  { id: 'orbital', en: 'Orbital & Pterygopalatine', th: 'เบ้าตาและแอ่ง Pterygopalatine (Fig. 5-4)' },
  { id: 'cranial_base', en: 'Cranial Base (Sphenoid)', th: 'ฐานกะโหลกศีรษะ (Fig. 5-5)' },
  { id: 'caudal', en: 'Temporal & Occipital', th: 'กระดูกขมับและท้ายทอย (CN VII–XII)' },
  { id: 'internal', en: 'Cranial Cavity (Sagittal)', th: 'ภายในโพรงสมอง (ตัดแนวกลาง Fig. 5-14)' },
];

export default function App() {
  const isCompactScreen = () => typeof window !== 'undefined' && window.innerWidth < 1180;

  const [specimenMode, setSpecimenMode] = useState('cornell');
  const [renderMode, setRenderMode] = useState('ct');
  const [lang, setLang] = useState('both'); // 'both' | 'en' | 'th'
  const [leftOpen, setLeftOpen] = useState(() => !isCompactScreen());
  const [rightOpen, setRightOpen] = useState(() => !isCompactScreen());
  const [showToolsPopover, setShowToolsPopover] = useState(false);

  const [leftTab, setLeftTab] = useState('bones');
  const [rightTab, setRightTab] = useState('inspect');
  const [studySection, setStudySection] = useState('overview');

  const [selectedBoneId, setSelectedBoneId] = useState('basisphenoid');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState(null);
  const [selectedForamenId, setSelectedForamenId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [hideMandible, setHideMandible] = useState(false);
  const [hideCranium, setHideCranium] = useState(false);
  const [hideZygomatic, setHideZygomatic] = useState(false);
  const [isolatedBoneId, setIsolatedBoneId] = useState(null);
  const [jawOpenDeg, setJawOpenDeg] = useState(4);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [sagittalCut, setSagittalCut] = useState(false);
  const [labelMode, setLabelMode] = useState('pins');
  const [showPlanes, setShowPlanes] = useState({
    median: false,
    transverse: false,
    dorsal: false,
  });

  const [cameraCommand, setCameraCommand] = useState(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [lastPickedBoneId, setLastPickedBoneId] = useState(null);
  const [customModel, setCustomModel] = useState(null);
  const fileInputRef = useRef(null);

  const ui = getUiText(lang);
  const isEn = lang === 'en';
  const quizPickMode = rightTab === 'quiz' && QUIZ_QUESTIONS[quizIndex]?.type === 'pick3d';

  const selectedBone = selectedBoneId ? SKULL_BONES[selectedBoneId] : null;
  const selectedLandmark = selectedLandmarkId
    ? SKULL_LANDMARKS.find((l) => l.id === selectedLandmarkId)
    : null;
  const selectedForamen = selectedForamenId
    ? SKULL_FORAMINA.find((f) => f.id === selectedForamenId)
    : null;

  const boneDetailedForamina = useMemo(() => {
    if (!selectedBoneId) return [];
    return SKULL_FORAMINA.filter((f) => f.boneId === selectedBoneId);
  }, [selectedBoneId]);

  const toggleLeft = () => {
    setLeftOpen((v) => {
      const next = !v;
      if (next && isCompactScreen()) setRightOpen(false);
      return next;
    });
  };

  const toggleRight = () => {
    setRightOpen((v) => {
      const next = !v;
      if (next && isCompactScreen()) setLeftOpen(false);
      return next;
    });
  };

  const filteredBonesByRegion = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SKULL_REGIONS.map((region) => {
      const bones = Object.values(SKULL_BONES).filter((b) => {
        if (b.region !== region.id) return false;
        if (!q) return true;
        const haystack = [
          b.en,
          b.th,
          b.latin,
          ...b.landmarks.map((l) => `${l.en} ${l.th}`),
          ...b.foramina.map((f) => `${f.name} ${f.passes}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
      return { ...region, bones };
    }).filter((r) => r.bones.length > 0);
  }, [searchQuery]);

  const filteredForaminaByGroup = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FORAMEN_GROUPS.map((grp) => {
      const items = SKULL_FORAMINA.filter((f) => {
        if (f.region !== grp.id) return false;
        if (!q) return true;
        return `${f.en} ${f.th} ${f.latin} ${f.passes} ${f.clinicalTh}`
          .toLowerCase()
          .includes(q);
      });
      return { ...grp, items };
    }).filter((g) => g.items.length > 0);
  }, [searchQuery]);

  const handleSelectBone = (boneId) => {
    setSelectedBoneId(boneId);
    setSelectedLandmarkId(null);
    setSelectedForamenId(null);
    if (!isCompactScreen()) setRightOpen(true);
    if (quizPickMode) setLastPickedBoneId(boneId);
  };

  const handleSelectLandmark = (lm) => {
    setSelectedBoneId(lm.boneId);
    setSelectedLandmarkId(lm.id);
    setSelectedForamenId(null);
    setRightOpen(true);
    if (isCompactScreen()) setLeftOpen(false);
    if (rightTab === 'quiz') setRightTab('inspect');
  };

  const handleSelectForamen = (f) => {
    setSelectedBoneId(f.boneId);
    setSelectedForamenId(f.id);
    setSelectedLandmarkId(null);
    setStudySection('foramina');
    if (isCompactScreen()) setLeftOpen(false);
    else setRightOpen(true);
    if (rightTab === 'quiz') setRightTab('inspect');

    if (f.region === 'internal') {
      setSagittalCut(true);
    } else if (f.region === 'orbital' || f.region === 'cranial_base') {
      setHideZygomatic(true);
      setHideMandible(true);
    } else if (f.region === 'palatal') {
      setHideMandible(true);
    } else if (f.attachedToJaw) {
      setSpecimenMode('nih');
      setHideMandible(false);
    }
    if (f.cameraView) {
      setCameraCommand({ ...f.cameraView, ts: Date.now() });
    }
  };

  const openSagittalCavityView = () => {
    setSagittalCut(true);
    setLabelMode('foramina');
    if (isCompactScreen()) setRightOpen(false);
    setCameraCommand({ pos: [7.6, 0.45, -0.35], target: [0.1, 0.1, -0.75], ts: Date.now() });
  };

  const focusBone = (boneId) => {
    const b = SKULL_BONES[boneId];
    if (!b) return;
    setSelectedBoneId(boneId);
    setSelectedForamenId(null);
    if (isCompactScreen()) setLeftOpen(false);
    else setRightOpen(true);
    if (b.cameraView) {
      setCameraCommand({ ...b.cameraView, ts: Date.now() });
    }
  };

  const switchLeftTab = (tab) => {
    setLeftTab(tab);
    if (tab === 'foramina') setLabelMode('foramina');
    else if (labelMode === 'foramina') setLabelMode('pins');
  };

  const resetAll = () => {
    setHideMandible(false);
    setHideCranium(false);
    setHideZygomatic(false);
    setIsolatedBoneId(null);
    setJawOpenDeg(4);
    setExplodeAmount(0);
    setSagittalCut(false);
    setShowPlanes({ median: false, transverse: false, dorsal: false });
    setCustomModel(null);
    setSelectedForamenId(null);
    setSelectedLandmarkId(null);
    setCameraCommand({ pos: [9.0, 1.35, 3.6], target: [0, 0.0, 0.0], ts: Date.now() });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['glb', 'gltf', 'stl'].includes(ext)) {
      alert(isEn ? 'Supported formats: .glb, .gltf, or .stl' : 'รองรับเฉพาะไฟล์ 3 มิติ นามสกุล .glb, .gltf หรือ .stl');
      return;
    }
    setCustomModel({ url: URL.createObjectURL(file), ext, name: file.name });
  };

  return (
    <div className="studio-root">
      {/* SIGNATURE BIOMEDICAL STUDIO AURA BACKDROP */}
      <div className="studio-aura" aria-hidden="true" />
      <div className="studio-reticle" aria-hidden="true" />

      {/* FULL-BLEED 100VW × 100DVH 3D VIEWPORT */}
      <div className="fullbleed-stage">
        <SkullViewer3D
          specimenMode={specimenMode}
          renderMode={renderMode}
          lang={lang}
          selectedBoneId={selectedBoneId}
          selectedLandmarkId={selectedLandmarkId}
          selectedForamenId={selectedForamenId}
          onSelectBone={handleSelectBone}
          onSelectLandmark={handleSelectLandmark}
          onSelectForamen={handleSelectForamen}
          hideMandible={hideMandible}
          hideCranium={hideCranium}
          hideZygomatic={hideZygomatic}
          isolatedBoneId={isolatedBoneId}
          jawOpenDeg={jawOpenDeg}
          explodeAmount={explodeAmount}
          sagittalCut={sagittalCut}
          labelMode={labelMode}
          showPlanes={showPlanes}
          cameraCommand={cameraCommand}
          customModelUrl={customModel}
          quizPickMode={quizPickMode}
        />
      </div>

      {/* FLOATING BIOMEDICAL TOP HEADER */}
      <header className="hud-top">
        <div className="hud-cluster">
          <button
            className={`hud-icon-btn ${leftOpen ? 'active' : ''}`}
            onClick={toggleLeft}
            title={ui.listBones}
          >
            {leftOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>

          <div className="brand-pill">
            <span className="brand-crest">
              <Bone size={13} />
            </span>
            <span className="brand-name">VetAtlas 3D</span>
            <span className="brand-sep">·</span>
            <span className="brand-spec">{ui.appSub}</span>
          </div>
        </div>

        {/* Center Segmented Controls */}
        <div className="hud-cluster center">
          <div className="pill-group">
            <button
              className={specimenMode === 'cornell' ? 'active' : ''}
              onClick={() => setSpecimenMode('cornell')}
            >
              {ui.specimenCornell}
            </button>
            <button
              className={specimenMode === 'nih' ? 'active' : ''}
              onClick={() => setSpecimenMode('nih')}
            >
              {ui.specimenNih}
            </button>
          </div>

          <div className="pill-group">
            <button className={renderMode === 'ct' ? 'active' : ''} onClick={() => setRenderMode('ct')}>
              {ui.modeCt}
            </button>
            <button className={renderMode === 'atlas' ? 'active' : ''} onClick={() => setRenderMode('atlas')}>
              {ui.modeAtlas}
            </button>
          </div>

          <div className="pill-group">
            <button className={labelMode === 'pins' ? 'active' : ''} onClick={() => setLabelMode('pins')}>
              {ui.labelPins}
            </button>
            <button
              className={labelMode === 'foramina' ? 'active' : ''}
              onClick={() => {
                setLabelMode('foramina');
                setLeftTab('foramina');
              }}
            >
              {ui.labelForamina}
            </button>
            <button className={labelMode === 'all_lines' ? 'active' : ''} onClick={() => setLabelMode('all_lines')}>
              {ui.labelLines}
            </button>
            <button className={labelMode === 'off' ? 'active' : ''} onClick={() => setLabelMode('off')}>
              {ui.labelOff}
            </button>
          </div>

          {/* Language Switcher: Bilingual / English / Thai */}
          <div className="pill-group lang-group">
            <button className={lang === 'both' ? 'active' : ''} onClick={() => setLang('both')}>
              ไทย·EN
            </button>
            <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>
              EN
            </button>
            <button className={lang === 'th' ? 'active' : ''} onClick={() => setLang('th')}>
              ไทย
            </button>
          </div>
        </div>

        {/* Right Mode & Tools */}
        <div className="hud-cluster">
          <div className="pill-group">
            <button
              className={rightTab === 'inspect' ? 'active' : ''}
              onClick={() => {
                setRightTab('inspect');
                setRightOpen(true);
                if (isCompactScreen()) setLeftOpen(false);
              }}
            >
              <BookOpen size={13} /> {ui.tabRead}
            </button>
            <button
              className={rightTab === 'atlas' ? 'active' : ''}
              onClick={() => {
                setRightTab('atlas');
                setRightOpen(true);
                if (isCompactScreen()) setLeftOpen(false);
              }}
            >
              <BookMarked size={13} /> {ui.tabAtlas}
            </button>
            <button
              className={rightTab === 'quiz' ? 'active' : ''}
              onClick={() => {
                setRightTab('quiz');
                setRightOpen(true);
                if (isCompactScreen()) setLeftOpen(false);
              }}
            >
              <GraduationCap size={13} /> {ui.tabQuiz}
            </button>
            <button
              className={rightTab === 'ai' ? 'active' : ''}
              onClick={() => {
                setRightTab('ai');
                setRightOpen(true);
                if (isCompactScreen()) setLeftOpen(false);
              }}
            >
              <Sparkles size={13} /> {ui.tabAi}
            </button>
          </div>

          <button
            className={`hud-icon-btn ${showToolsPopover ? 'active' : ''}`}
            onClick={() => setShowToolsPopover((v) => !v)}
            title={ui.lblToolsTitle}
          >
            <SlidersHorizontal size={15} />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf,.stl"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
          {customModel ? (
            <button className="hud-icon-btn warn" onClick={() => setCustomModel(null)}>
              ✕
            </button>
          ) : (
            <button
              className="hud-icon-btn"
              onClick={() => fileInputRef.current?.click()}
              title="Import .GLB / .STL"
            >
              <Upload size={15} />
            </button>
          )}
        </div>
      </header>

      {/* FLOATING DISSECTION TOOLS POPOVER */}
      {showToolsPopover && (
        <div className="tools-popover glass-card">
          <div className="popover-head">
            <span>{ui.lblToolsTitle}</span>
            <button onClick={() => setShowToolsPopover(false)}>✕</button>
          </div>

          <div className="slider-row">
            <div className="slider-head">
              <span>{ui.lblJawSlider}</span>
              <span className="mono">{jawOpenDeg}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="42"
              step="1"
              value={jawOpenDeg}
              onChange={(e) => setJawOpenDeg(Number(e.target.value))}
            />
          </div>

          <div className="slider-row">
            <div className="slider-head">
              <span>{ui.lblExplodeSlider}</span>
              <span className="mono">{Math.round(explodeAmount * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={explodeAmount}
              onChange={(e) => setExplodeAmount(Number(e.target.value))}
            />
          </div>

          <div className="toggle-grid">
            <button
              className={`toggle-chip ${sagittalCut ? 'active' : ''}`}
              onClick={() => setSagittalCut((v) => !v)}
            >
              <Scissors size={13} /> {ui.btnSagittal}
            </button>
            <button
              className={`toggle-chip ${hideMandible ? 'active' : ''}`}
              onClick={() => setHideMandible((v) => !v)}
            >
              {hideMandible ? <Eye size={13} /> : <EyeOff size={13} />}{' '}
              {hideMandible ? ui.lblShowJaw : ui.lblHideJaw}
            </button>
          </div>

          <div className="planes-row">
            <span className="planes-title">
              <Compass size={12} /> {ui.lblPlanes}:
            </span>
            {['median', 'transverse', 'dorsal'].map((pl) => (
              <button
                key={pl}
                className={`plane-btn ${pl} ${showPlanes[pl] ? 'active' : ''}`}
                onClick={() => setShowPlanes((prev) => ({ ...prev, [pl]: !prev[pl] }))}
              >
                {pl[0].toUpperCase() + pl.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FLOATING LEFT ATLAS DRAWER */}
      {leftOpen && (
        <aside className="floating-drawer left glass-card">
          <div className="drawer-top-strip">
            <span className="drawer-top-title">
              <Layers size={13} /> {leftTab === 'bones' ? ui.listBones : ui.listForamina}
            </span>
            <button className="minimize-pill" onClick={() => setLeftOpen(false)}>
              <ChevronDown size={13} /> {ui.btnMinimize}
            </button>
          </div>

          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder={ui.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="drawer-tabs">
            <button className={leftTab === 'bones' ? 'active' : ''} onClick={() => switchLeftTab('bones')}>
              <Bone size={13} /> {isEn ? 'Bones (18)' : 'กระดูก (18)'}
            </button>
            <button className={leftTab === 'foramina' ? 'active' : ''} onClick={() => switchLeftTab('foramina')}>
              <CircleDot size={13} /> {isEn ? 'Foramina (32)' : 'รูเปิด (32)'}
            </button>
          </div>

          <div className="quick-dissect-strip">
            <button className={hideZygomatic ? 'active' : ''} onClick={() => setHideZygomatic((v) => !v)}>
              {hideZygomatic ? <Eye size={12} /> : <EyeOff size={12} />} {ui.btnCutZygomatic}
            </button>
            <button className={sagittalCut ? 'active' : ''} onClick={() => setSagittalCut((v) => !v)}>
              <Scissors size={12} /> {ui.btnSagittal}
            </button>
            <button
              className={explodeAmount > 0.2 ? 'active' : ''}
              onClick={() => setExplodeAmount((v) => (v > 0.2 ? 0 : 0.75))}
            >
              {explodeAmount > 0.2 ? ui.btnAssemble : ui.btnExplode}
            </button>
          </div>

          <div className="drawer-scroll">
            {leftTab === 'bones'
              ? filteredBonesByRegion.map((region) => (
                  <div key={region.id} className="region-group">
                    <div className="region-header">
                      <span className="region-dot" style={{ backgroundColor: region.color }} />
                      <span>{lang === 'th' ? region.th : region.en}</span>
                    </div>
                    {region.bones.map((bone) => (
                      <button
                        key={bone.id}
                        className={`list-item ${selectedBoneId === bone.id ? 'selected' : ''}`}
                        onClick={() => focusBone(bone.id)}
                      >
                        <span className="item-swatch" style={{ backgroundColor: bone.color }} />
                        <div className="item-text">
                          <div className="item-title">{lang === 'th' ? bone.th : bone.en}</div>
                          {lang === 'both' && <div className="item-sub">{bone.th}</div>}
                        </div>
                      </button>
                    ))}
                  </div>
                ))
              : filteredForaminaByGroup.map((grp) => (
                  <div key={grp.id} className="region-group">
                    <div className="region-header">
                      <span
                        className="region-dot"
                        style={{ backgroundColor: grp.items[0]?.color || '#38bdf8' }}
                      />
                      <span>{lang === 'th' ? grp.th : grp.en}</span>
                    </div>
                    {grp.items.map((f) => (
                      <button
                        key={f.id}
                        className={`list-item ${selectedForamenId === f.id ? 'selected' : ''}`}
                        onClick={() => handleSelectForamen(f)}
                      >
                        <span className="item-swatch round" style={{ backgroundColor: f.color }} />
                        <div className="item-text">
                          <div className="item-title">
                            {f.examHighlight ? '★ ' : ''}
                            {lang === 'th' ? f.th : f.en}
                          </div>
                          <div className="item-sub">{f.passes}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                ))}
          </div>
        </aside>
      )}

      {/* FLOATING RIGHT EDITORIAL READING SHEET (DESKTOP SIDE CARD / MOBILE BOTTOM SHEET!) */}
      {rightOpen ? (
        <aside className="floating-drawer right glass-card">
          {/* Mobile Bottom-Sheet Drag Handle + Prominent 1-Tap Minimize Bar */}
          <div className="sheet-minimize-bar">
            <div className="sheet-handle-pill" onClick={() => setRightOpen(false)} />
            <div className="sheet-bar-row">
              <span className="sheet-bar-label">
                {rightTab === 'quiz'
                  ? ui.tabQuiz
                  : rightTab === 'ai'
                    ? ui.tabAi
                    : rightTab === 'atlas'
                      ? ui.tabAtlas
                      : selectedBone
                        ? isEn ? selectedBone.en : selectedBone.th
                        : ui.tabRead}
              </span>
              <button className="minimize-pill" onClick={() => setRightOpen(false)}>
                <ChevronDown size={14} /> {ui.btnMinimize}
              </button>
            </div>
          </div>

          {rightTab === 'quiz' ? (
            <QuizPanel
              lang={lang}
              quizIndex={quizIndex}
              setQuizIndex={setQuizIndex}
              lastPickedBoneId={lastPickedBoneId}
              onClearPickedBone={() => setLastPickedBoneId(null)}
              onFocusBone={focusBone}
            />
          ) : rightTab === 'ai' ? (
            <VetAiTutor lang={lang} selectedBoneId={selectedBoneId} />
          ) : rightTab === 'atlas' ? (
            <TextbookAtlasPanel
              lang={lang}
              onSelectForamenById={handleSelectForamen}
              onOpenSagittalView={openSagittalCavityView}
              selectedForamenId={selectedForamenId}
            />
          ) : selectedBone ? (
            <div className="reading-sheet">
              {selectedForamen && (
                <div className="foramen-hero">
                  <div className="foramen-hero-badge">
                    <CircleDot size={12} /> Foramen Spotlight
                    {selectedForamen.ref && <span className="fh-ref">· {selectedForamen.ref}</span>}
                  </div>
                  <h3>{isEn ? selectedForamen.en : `${selectedForamen.en}`}</h3>
                  <div className="foramen-hero-sub">
                    {!isEn && `${selectedForamen.th} · `}
                    <em>{selectedForamen.latin}</em>
                  </div>
                  <div className="foramen-hero-box">
                    <span className="fh-label">{ui.lblPassages}</span>
                    <p>{selectedForamen.passes}</p>
                  </div>
                  {lang !== 'en' && <p className="foramen-hero-clin">{selectedForamen.clinicalTh}</p>}
                  {lang !== 'th' && selectedForamen.clinicalEn && (
                    <p className={isEn ? 'foramen-hero-clin' : 'read-p-en'}>
                      {selectedForamen.clinicalEn}
                    </p>
                  )}
                </div>
              )}

              <div className="sheet-header">
                <div className="sheet-eyebrow">
                  <span className="eyebrow-swatch" style={{ backgroundColor: selectedBone.color }} />
                  <span>{selectedBone.latin}</span>
                  <span>·</span>
                  <span>{selectedBone.paired ? ui.lblPaired : ui.lblUnpaired}</span>
                </div>

                <h1 className="sheet-title">{lang === 'th' ? selectedBone.th : selectedBone.en}</h1>
                {lang === 'both' && <div className="sheet-subtitle">{selectedBone.th}</div>}
                {selectedBone.textbookRef && (
                  <div className="sheet-tb-ref">Ref: {selectedBone.textbookRef}</div>
                )}

                {selectedLandmark && (
                  <div className="lm-focus-chip">
                    {isEn ? selectedLandmark.en : `${selectedLandmark.en} — ${selectedLandmark.th}`}
                  </div>
                )}

                <div className="sheet-quick-actions">
                  <button onClick={() => focusBone(selectedBone.id)}>
                    <Crosshair size={13} /> {ui.btnZoomBone}
                  </button>
                  <button
                    className={isolatedBoneId === selectedBone.id ? 'active' : ''}
                    onClick={() =>
                      setIsolatedBoneId((cur) => (cur === selectedBone.id ? null : selectedBone.id))
                    }
                  >
                    <Bone size={13} />{' '}
                    {isolatedBoneId === selectedBone.id ? ui.btnShowAll : ui.btnIsolate}
                  </button>
                  <button
                    className={labelMode === 'foramina' ? 'active' : ''}
                    onClick={() => {
                      setLabelMode((m) => (m === 'foramina' ? 'pins' : 'foramina'));
                      setStudySection('foramina');
                    }}
                  >
                    <CircleDot size={13} /> {ui.btnInspectForamina} ({boneDetailedForamina.length})
                  </button>
                </div>
              </div>

              <div className="reading-tabs">
                <button
                  className={studySection === 'overview' ? 'active' : ''}
                  onClick={() => setStudySection('overview')}
                >
                  <BookOpen size={13} /> {ui.secOverview}
                </button>
                <button
                  className={studySection === 'foramina' ? 'active' : ''}
                  onClick={() => setStudySection('foramina')}
                >
                  <Brain size={13} /> {ui.secForamina}
                </button>
                <button
                  className={studySection === 'clinical' ? 'active' : ''}
                  onClick={() => setStudySection('clinical')}
                >
                  <Stethoscope size={13} /> {ui.secClinical}
                </button>
              </div>

              <div className="reading-body">
                {studySection === 'overview' && (
                  <>
                    <section className="read-block">
                      <h4 className="read-label">{ui.lblOverview}</h4>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.summaryTh}</p>}
                      {lang !== 'th' && <p className={isEn ? 'read-p-th' : 'read-p-en'}>{selectedBone.summaryEn}</p>}
                    </section>

                    <section className="read-block">
                      <h4 className="read-label">
                        {ui.lblLandmarks} ({selectedBone.landmarks.length})
                      </h4>
                      <div className="clean-card-list">
                        {selectedBone.landmarks.map((lm, i) => (
                          <div key={i} className="landmark-item">
                            <div className="landmark-item-head">
                              <span className="lm-num">{i + 1}</span>
                              <div>
                                <div className="lm-en">{lm.en}</div>
                                {lang !== 'en' && <div className="lm-th">{lm.th}</div>}
                              </div>
                            </div>
                            {lang !== 'en' && <p className="lm-desc">{lm.note}</p>}
                            {lang !== 'th' && lm.noteEn && (
                              <p className={isEn ? 'lm-desc' : 'lm-desc en-sub'}>{lm.noteEn}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="read-block">
                      <h4 className="read-label">{ui.lblArticulations}</h4>
                      <div className="pill-tags">
                        {selectedBone.articulations.map((a, i) => (
                          <span key={i} className="soft-tag">
                            {a}
                          </span>
                        ))}
                      </div>
                    </section>
                  </>
                )}

                {studySection === 'foramina' && (
                  <>
                    {boneDetailedForamina.length > 0 ? (
                      <section className="read-block">
                        <h4 className="read-label">{ui.lblForaminaOnBone}</h4>
                        <div className="clean-card-list">
                          {boneDetailedForamina.map((f) => (
                            <button
                              key={f.id}
                              className={`foramen-read-card ${selectedForamenId === f.id ? 'selected' : ''}`}
                              onClick={() => handleSelectForamen(f)}
                            >
                              <div className="frc-top">
                                <span className="item-swatch round" style={{ backgroundColor: f.color }} />
                                <div>
                                  <div className="frc-en">{f.en}</div>
                                  {!isEn && <div className="frc-th">{f.th}</div>}
                                </div>
                              </div>
                              <div className="frc-pass">
                                <strong>{ui.lblPassages}:</strong> {f.passes}
                              </div>
                              {lang !== 'en' && <div className="frc-clin">{f.clinicalTh}</div>}
                              {lang !== 'th' && f.clinicalEn && (
                                <div className="frc-clin">{f.clinicalEn}</div>
                              )}
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : selectedBone.foramina.length > 0 ? (
                      <section className="read-block">
                        <h4 className="read-label">{ui.lblPassages}</h4>
                        <div className="clean-card-list">
                          {selectedBone.foramina.map((f, i) => (
                            <div key={i} className="landmark-item">
                              <div className="lm-en">{f.name}</div>
                              <p className="lm-desc">→ {f.passes}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    ) : (
                      <div className="empty-note">
                        {ui.noForaminaNote}{' '}
                        <button
                          className="inline-link"
                          onClick={() => {
                            setLeftOpen(true);
                            switchLeftTab('foramina');
                          }}
                        >
                          {ui.all32ForaminaLink}
                        </button>
                      </div>
                    )}
                  </>
                )}

                {studySection === 'clinical' && (
                  <>
                    <section className="callout-box emerald">
                      <div className="cb-head">
                        <CheckCircle2 size={15} /> {ui.lblSiding}
                      </div>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.sidingTipsTh}</p>}
                      {lang !== 'th' && (
                        <p className={isEn ? 'read-p-th' : 'read-p-en'}>{selectedBone.sidingTipsEn}</p>
                      )}
                    </section>

                    <section className="callout-box amber">
                      <div className="cb-head">
                        <Stethoscope size={15} /> {ui.lblClinical}
                      </div>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.clinicalTh}</p>}
                      {lang !== 'th' && (
                        <p className={isEn ? 'read-p-th' : 'read-p-en'}>{selectedBone.clinicalEn}</p>
                      )}
                    </section>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </aside>
      ) : (
        /* SLEEK FLOATING MINI-PILL WHEN EXPLANATION CARD IS MINIMIZED! */
        selectedBone && (
          <button className="minimized-info-pill glass-pill" onClick={toggleRight}>
            <span className="item-swatch" style={{ backgroundColor: selectedBone.color }} />
            <div className="mini-pill-text">
              <strong>{isEn ? selectedBone.en : selectedBone.th}</strong>
              <span>{selectedBone.latin}</span>
            </div>
            <span className="mini-expand-tag">
              <ChevronUp size={14} /> {ui.btnExpand}
            </span>
          </button>
        )
      )}

      {(quizPickMode || sagittalCut) && (
        <div className="center-status-pill">
          {quizPickMode ? ui.statusQuiz : ui.statusSagittal}
        </div>
      )}

      {/* FLOATING BOTTOM CAMERA DOCK (ADAPTS FOR DESKTOP, IPAD & MOBILE!) */}
      <nav className="hud-bottom glass-pill">
        <button className="cam-btn mobile-only" onClick={toggleLeft}>
          <Layers size={13} /> {ui.mobileAtlasBtn}
        </button>
        <button
          className={`cam-btn mobile-only ${hideZygomatic ? 'active-chip' : ''}`}
          onClick={() => setHideZygomatic((v) => !v)}
        >
          <EyeOff size={13} /> {ui.btnCutZygomatic}
        </button>
        <span className="dock-divider mobile-only" />
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            className="cam-btn"
            onClick={() =>
              setCameraCommand({ pos: preset.pos, target: preset.target, ts: Date.now() })
            }
          >
            {lang === 'th' ? preset.labelTh : preset.labelEn}
          </button>
        ))}
        <span className="dock-divider" />
        <button className="cam-btn reset" onClick={resetAll}>
          <RotateCcw size={13} /> {ui.resetBtn}
        </button>
      </nav>
    </div>
  );
}
