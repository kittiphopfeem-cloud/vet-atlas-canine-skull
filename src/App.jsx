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
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
  Compass,
  Brain,
  CheckCircle2,
  BookMarked,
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

const FORAMEN_GROUPS = [
  { id: 'facial', en: 'Facial & Mandible', th: 'ใบหน้า & ขากรรไกรล่าง' },
  { id: 'palatal', en: 'Hard Palate', th: 'เพดานปากแข็ง (Ventral)' },
  { id: 'orbital', en: 'Orbital & Pterygopalatine', th: 'เบ้าตา (Fig. 5-4)' },
  { id: 'cranial_base', en: 'Cranial Base (Sphenoid)', th: 'ฐานกะโหลก (Fig. 5-5)' },
  { id: 'caudal', en: 'Ear & Occipital', th: 'หู & ท้ายทอย (CN VII–XII)' },
  { id: 'internal', en: 'Cranial Cavity (Sagittal)', th: 'ในโพรงสมอง (ผ่ากลาง Fig. 5-14)' },
];

export default function App() {
  const isCompactScreen = () => typeof window !== 'undefined' && window.innerWidth < 1180;
  const [specimenMode, setSpecimenMode] = useState('cornell'); // 'cornell' (22-piece Micro-CT) | 'nih' (+ Mandible)
  const [renderMode, setRenderMode] = useState('ct'); // 'ct' | 'atlas'
  const [lang, setLang] = useState('both'); // 'both' | 'en' | 'th'
  const [leftOpen, setLeftOpen] = useState(() => !isCompactScreen());
  const [rightOpen, setRightOpen] = useState(() => !isCompactScreen());
  const [showToolsPopover, setShowToolsPopover] = useState(false);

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

  const [leftTab, setLeftTab] = useState('bones'); // 'bones' | 'foramina'
  const [rightTab, setRightTab] = useState('inspect'); // 'inspect' | 'quiz' | 'ai'
  const [studySection, setStudySection] = useState('overview'); // 'overview' | 'foramina' | 'clinical'

  const [selectedBoneId, setSelectedBoneId] = useState('basisphenoid');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState(null);
  const [selectedForamenId, setSelectedForamenId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Dissection & Display Controls
  const [hideMandible, setHideMandible] = useState(false);
  const [hideCranium, setHideCranium] = useState(false);
  const [hideZygomatic, setHideZygomatic] = useState(false);
  const [isolatedBoneId, setIsolatedBoneId] = useState(null);
  const [jawOpenDeg, setJawOpenDeg] = useState(4);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [sagittalCut, setSagittalCut] = useState(false);
  const [labelMode, setLabelMode] = useState('pins'); // 'pins' | 'foramina' | 'all_lines' | 'off'
  const [showPlanes, setShowPlanes] = useState({
    median: false,
    transverse: false,
    dorsal: false,
  });

  const [cameraCommand, setCameraCommand] = useState(null);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [lastPickedBoneId, setLastPickedBoneId] = useState(null);

  // Custom .glb / .stl model import
  const [customModel, setCustomModel] = useState(null);
  const fileInputRef = useRef(null);

  const quizPickMode =
    rightTab === 'quiz' && QUIZ_QUESTIONS[quizIndex]?.type === 'pick3d';

  const selectedBone = selectedBoneId ? SKULL_BONES[selectedBoneId] : null;
  const selectedLandmark = selectedLandmarkId
    ? SKULL_LANDMARKS.find((l) => l.id === selectedLandmarkId)
    : null;
  const selectedForamen = selectedForamenId
    ? SKULL_FORAMINA.find((f) => f.id === selectedForamenId)
    : null;

  // All 23-foramina entries belonging to the currently selected bone
  const boneDetailedForamina = useMemo(() => {
    if (!selectedBoneId) return [];
    return SKULL_FORAMINA.filter((f) => f.boneId === selectedBoneId);
  }, [selectedBoneId]);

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
    setRightOpen(true);
    if (quizPickMode) {
      setLastPickedBoneId(boneId);
    }
  };

  const handleSelectLandmark = (lm) => {
    setSelectedBoneId(lm.boneId);
    setSelectedLandmarkId(lm.id);
    setSelectedForamenId(null);
    setRightOpen(true);
    if (rightTab === 'quiz') setRightTab('inspect');
  };

  const handleSelectForamen = (f) => {
    setSelectedBoneId(f.boneId);
    setSelectedForamenId(f.id);
    setSelectedLandmarkId(null);
    setRightOpen(true);
    setStudySection('foramina');
    if (rightTab === 'quiz') setRightTab('inspect');
    if (f.region === 'internal') {
      setSagittalCut(true);
    } else if (f.region === 'orbital' || f.region === 'cranial_base') {
      // Auto-cut Zygomatic arch (like Miller's Fig. 5-2!) so Optic/Orbital/Alar/Oval foramina are 100% unobstructed!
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
    setCameraCommand({ pos: [7.6, 0.45, -0.35], target: [0.1, 0.1, -0.75], ts: Date.now() });
  };

  const focusBone = (boneId) => {
    const b = SKULL_BONES[boneId];
    if (!b) return;
    setSelectedBoneId(boneId);
    setSelectedForamenId(null);
    setRightOpen(true);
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
      alert('รองรับเฉพาะไฟล์ 3D นามสกุล .glb, .gltf หรือ .stl ครับ');
      return;
    }
    setCustomModel({ url: URL.createObjectURL(file), ext, name: file.name });
  };

  return (
    <div className="studio-root">
      {/* FULL-BLEED 100VW × 100VH 3D VIEWPORT */}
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

      {/* FLOATING MINIMALIST TOP HEADER */}
      <header className="hud-top">
        <div className="hud-cluster">
          <button
            className={`hud-icon-btn ${leftOpen ? 'active' : ''}`}
            onClick={toggleLeft}
            title={leftOpen ? 'ซ่อนแถบสารบัญซ้าย' : 'เปิดแถบสารบัญกระดูก & 32 รู'}
          >
            {leftOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>

          <div className="brand-pill">
            <span className="brand-dot" />
            <span className="brand-name">VetAtlas 3D</span>
            <span className="brand-sep">/</span>
            <span className="brand-spec">Canine Skull HRCT</span>
          </div>
        </div>

        {/* Center Minimal Segmented Controls */}
        <div className="hud-cluster center">
          <div className="pill-group" title="สลับโมเดล: Cornell Micro-CT แยก 22 ชิ้น (รูชัด 0.45mm) หรือ NIH HRCT (+ขากรรไกรล่าง)">
            <button
              className={specimenMode === 'cornell' ? 'active' : ''}
              onClick={() => setSpecimenMode('cornell')}
            >
              Cornell 22 ชิ้น
            </button>
            <button
              className={specimenMode === 'nih' ? 'active' : ''}
              onClick={() => setSpecimenMode('nih')}
            >
              + ขากรรไกร
            </button>
          </div>

          <div className="pill-group">
            <button
              className={renderMode === 'ct' ? 'active' : ''}
              onClick={() => setRenderMode('ct')}
            >
              CT Bone
            </button>
            <button
              className={renderMode === 'atlas' ? 'active' : ''}
              onClick={() => setRenderMode('atlas')}
            >
              Color Atlas
            </button>
          </div>

          <div className="pill-group">
            <button
              className={labelMode === 'pins' ? 'active' : ''}
              onClick={() => setLabelMode('pins')}
            >
              Pins
            </button>
            <button
              className={labelMode === 'foramina' ? 'active' : ''}
              onClick={() => {
                setLabelMode('foramina');
                setLeftTab('foramina');
              }}
            >
              30 รู (Foramina)
            </button>
            <button
              className={labelMode === 'all_lines' ? 'active' : ''}
              onClick={() => setLabelMode('all_lines')}
            >
              Lines
            </button>
            <button
              className={labelMode === 'off' ? 'active' : ''}
              onClick={() => setLabelMode('off')}
            >
              Off
            </button>
          </div>

          <div className="pill-group">
            <button className={lang === 'both' ? 'active' : ''} onClick={() => setLang('both')}>
              EN·TH
            </button>
            <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>
              EN
            </button>
            <button className={lang === 'th' ? 'active' : ''} onClick={() => setLang('th')}>
              ไทย
            </button>
          </div>
        </div>

        {/* Right Study Mode & Tools */}
        <div className="hud-cluster">
          <div className="pill-group">
            <button
              className={rightTab === 'inspect' ? 'active' : ''}
              onClick={() => {
                setRightTab('inspect');
                setRightOpen(true);
              }}
            >
              <BookOpen size={13} /> Read
            </button>
            <button
              className={rightTab === 'atlas' ? 'active' : ''}
              onClick={() => {
                setRightTab('atlas');
                setRightOpen(true);
              }}
            >
              <BookMarked size={13} /> ตำรา
            </button>
            <button
              className={rightTab === 'quiz' ? 'active' : ''}
              onClick={() => {
                setRightTab('quiz');
                setRightOpen(true);
              }}
            >
              <GraduationCap size={13} /> Quiz
            </button>
            <button
              className={rightTab === 'ai' ? 'active' : ''}
              onClick={() => {
                setRightTab('ai');
                setRightOpen(true);
              }}
            >
              <Sparkles size={13} /> AI
            </button>
          </div>

          <button
            className={`hud-icon-btn ${showToolsPopover ? 'active' : ''}`}
            onClick={() => setShowToolsPopover((v) => !v)}
            title="เครื่องมือผ่าตัด 3D (อ้าปาก, ผ่ากลาง, ระนาบ)"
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
            <button className="hud-icon-btn warn" onClick={() => setCustomModel(null)} title="ปิดไฟล์ที่นำเข้า">
              ✕
            </button>
          ) : (
            <button
              className="hud-icon-btn"
              onClick={() => fileInputRef.current?.click()}
              title="นำเข้าไฟล์ .GLB / .STL"
            >
              <Upload size={15} />
            </button>
          )}

          <button
            className={`hud-icon-btn ${rightOpen ? 'active' : ''}`}
            onClick={toggleRight}
            title={rightOpen ? 'ซ่อนแผงอ่านเนื้อหา' : 'เปิดแผงอ่านเนื้อหา'}
          >
            {rightOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
          </button>
        </div>
      </header>

      {/* FLOATING DISSECTION TOOLS POPOVER (CLEAN & UNCLUTTERED!) */}
      {showToolsPopover && (
        <div className="tools-popover glass-card">
          <div className="popover-head">
            <span>3D Dissection &amp; Cutaway</span>
            <button onClick={() => setShowToolsPopover(false)}>✕</button>
          </div>

          <div className="slider-row">
            <div className="slider-head">
              <span>อ้า-หุบขากรรไกร (TMJ)</span>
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
              <span>แยกขากรรไกรล่าง (Separate)</span>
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
              <Scissors size={13} /> ผ่ากลาง CT (Sagittal)
            </button>
            <button
              className={`toggle-chip ${hideMandible ? 'active' : ''}`}
              onClick={() => setHideMandible((v) => !v)}
            >
              {hideMandible ? <Eye size={13} /> : <EyeOff size={13} />}{' '}
              {hideMandible ? 'แสดงขากรรไกร' : 'ซ่อนขากรรไกร'}
            </button>
          </div>

          <div className="planes-row">
            <span className="planes-title">
              <Compass size={12} /> Planes:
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
          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder="ค้นหากระดูก / รูประสาท (CN V2, Optic)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="drawer-tabs">
            <button
              className={leftTab === 'bones' ? 'active' : ''}
              onClick={() => switchLeftTab('bones')}
            >
              <Bone size={13} /> กระดูก (18)
            </button>
            <button
              className={leftTab === 'foramina' ? 'active' : ''}
              onClick={() => switchLeftTab('foramina')}
            >
              <CircleDot size={13} /> รูบนกะโหลก ({SKULL_FORAMINA.length})
            </button>
          </div>

          {/* Quick 1-click Dissection Strip */}
          <div className="quick-dissect-strip">
            <button
              className={hideZygomatic ? 'active' : ''}
              onClick={() => setHideZygomatic((v) => !v)}
              title="ถอด Zygomatic Arch เหมือนรูป Miller's Fig. 5-2 เพื่อส่อง Optic/Orbital/Alar/Oval foramina ชัดๆ!"
            >
              {hideZygomatic ? <Eye size={12} /> : <EyeOff size={12} />} โหนกแก้ม
            </button>
            <button
              className={sagittalCut ? 'active' : ''}
              onClick={() => setSagittalCut((v) => !v)}
            >
              <Scissors size={12} /> ผ่ากลาง
            </button>
            <button
              className={explodeAmount > 0.2 ? 'active' : ''}
              onClick={() => setExplodeAmount((v) => (v > 0.2 ? 0 : 0.75))}
              title="แยกชิ้นกระดูกทั้ง 22 ชิ้นออกจากกัน (Exploded View)"
            >
              {explodeAmount > 0.2 ? 'ประกอบกลับ' : 'แยก 22 ชิ้น'}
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
                          <div className="item-title">
                            {lang === 'th' ? bone.th : bone.en}
                          </div>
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
                        <span
                          className="item-swatch round"
                          style={{ backgroundColor: f.color }}
                        />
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

      {/* FLOATING RIGHT EDITORIAL READING SHEET / QUIZ / AI TUTOR */}
      {rightOpen && (
        <aside className="floating-drawer right glass-card">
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
            <VetAiTutor selectedBoneId={selectedBoneId} />
          ) : rightTab === 'atlas' ? (
            <TextbookAtlasPanel
              onSelectForamenById={handleSelectForamen}
              onOpenSagittalView={openSagittalCavityView}
              selectedForamenId={selectedForamenId}
            />
          ) : selectedBone ? (
            <div className="reading-sheet">
              {/* Selected Foramen Spotlight (if user clicked a foramen!) */}
              {selectedForamen && (
                <div className="foramen-hero">
                  <div className="foramen-hero-badge">
                    <CircleDot size={12} /> Foramen Spotlight
                    {selectedForamen.ref && (
                      <span className="fh-ref">· {selectedForamen.ref}</span>
                    )}
                  </div>
                  <h3>
                    {selectedForamen.examHighlight ? '⭐ ' : ''}
                    {selectedForamen.en}
                  </h3>
                  <div className="foramen-hero-sub">
                    {selectedForamen.th} · <em>{selectedForamen.latin}</em>
                  </div>
                  <div className="foramen-hero-box">
                    <span className="fh-label">โครงสร้างที่ลอดผ่าน (Passages)</span>
                    <p>{selectedForamen.passes}</p>
                  </div>
                  <p className="foramen-hero-clin">💡 {selectedForamen.clinicalTh}</p>
                </div>
              )}

              {/* Editorial Bone Title Header */}
              <div className="sheet-header">
                <div className="sheet-eyebrow">
                  <span
                    className="eyebrow-swatch"
                    style={{ backgroundColor: selectedBone.color }}
                  />
                  <span>{selectedBone.latin}</span>
                  <span>·</span>
                  <span>{selectedBone.paired ? 'กระดูกคู่ (Paired)' : 'กระดูกเดี่ยว (Unpaired)'}</span>
                </div>

                <h1 className="sheet-title">
                  {lang === 'th' ? selectedBone.th : selectedBone.en}
                </h1>
                {lang === 'both' && <div className="sheet-subtitle">{selectedBone.th}</div>}
                {selectedBone.textbookRef && (
                  <div className="sheet-tb-ref">📖 {selectedBone.textbookRef}</div>
                )}

                {selectedLandmark && (
                  <div className="lm-focus-chip">
                    📍 {selectedLandmark.en} — {selectedLandmark.th}
                  </div>
                )}

                <div className="sheet-quick-actions">
                  <button onClick={() => focusBone(selectedBone.id)}>
                    <Crosshair size={13} /> ซูมดูชิ้นนี้
                  </button>
                  <button
                    className={isolatedBoneId === selectedBone.id ? 'active' : ''}
                    onClick={() =>
                      setIsolatedBoneId((cur) =>
                        cur === selectedBone.id ? null : selectedBone.id
                      )
                    }
                    title="แยกกระดูกชิ้นนี้ออกมาหมุนดูเดี่ยวๆ 360° (ใช้ได้ดีมากกับ Basisphenoid / Presphenoid!)"
                  >
                    <Bone size={13} />{' '}
                    {isolatedBoneId === selectedBone.id ? 'แสดงทั้งหัว' : 'แยกดูเดี่ยว'}
                  </button>
                  <button
                    className={labelMode === 'foramina' ? 'active' : ''}
                    onClick={() => {
                      setLabelMode((m) => (m === 'foramina' ? 'pins' : 'foramina'));
                      setStudySection('foramina');
                    }}
                  >
                    <CircleDot size={13} /> ส่องรู ({boneDetailedForamina.length})
                  </button>
                </div>
              </div>

              {/* Clean 3-Tab Reading Navigation (Prevents Wall of Text!) */}
              <div className="reading-tabs">
                <button
                  className={studySection === 'overview' ? 'active' : ''}
                  onClick={() => setStudySection('overview')}
                >
                  <BookOpen size={13} /> สรุป &amp; ปุ่มกระดูก
                </button>
                <button
                  className={studySection === 'foramina' ? 'active' : ''}
                  onClick={() => setStudySection('foramina')}
                >
                  <Brain size={13} /> รู &amp; ประสาท
                </button>
                <button
                  className={studySection === 'clinical' ? 'active' : ''}
                  onClick={() => setStudySection('clinical')}
                >
                  <Stethoscope size={13} /> ติวสอบ &amp; คลินิก
                </button>
              </div>

              {/* Tab Content — Generous Spacing & Readable Thai Typography */}
              <div className="reading-body">
                {studySection === 'overview' && (
                  <>
                    <section className="read-block">
                      <h4 className="read-label">ลักษณะสำคัญ (Overview)</h4>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.summaryTh}</p>}
                      {lang !== 'th' && <p className="read-p-en">{selectedBone.summaryEn}</p>}
                    </section>

                    <section className="read-block">
                      <h4 className="read-label">
                        ปุ่มกระดูกที่ออกสอบบ่อย ({selectedBone.landmarks.length} จุด)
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
                            <p className="lm-desc">{lm.note}</p>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="read-block">
                      <h4 className="read-label">กระดูกที่เชื่อมต่อ (Articulations)</h4>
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
                        <h4 className="read-label">
                          รูเปิดบน {selectedBone.en} (คลิกเพื่อซูมดูบน 3D)
                        </h4>
                        <div className="clean-card-list">
                          {boneDetailedForamina.map((f) => (
                            <button
                              key={f.id}
                              className={`foramen-read-card ${
                                selectedForamenId === f.id ? 'selected' : ''
                              }`}
                              onClick={() => handleSelectForamen(f)}
                            >
                              <div className="frc-top">
                                <span
                                  className="item-swatch round"
                                  style={{ backgroundColor: f.color }}
                                />
                                <div>
                                  <div className="frc-en">{f.en}</div>
                                  <div className="frc-th">{f.th}</div>
                                </div>
                              </div>
                              <div className="frc-pass">
                                <strong>ลอดผ่าน:</strong> {f.passes}
                              </div>
                              <div className="frc-clin">{f.clinicalTh}</div>
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : selectedBone.foramina.length > 0 ? (
                      <section className="read-block">
                        <h4 className="read-label">รูเปิดและเส้นประสาทที่เกี่ยวข้อง</h4>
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
                        กระดูก <strong>{selectedBone.en}</strong> ไม่มีรูเปิดเส้นประสาทหลัก (Foramina) แต่คุณสามารถกดดู{' '}
                        <button
                          className="inline-link"
                          onClick={() => {
                            setLeftOpen(true);
                            switchLeftTab('foramina');
                          }}
                        >
                          รูบนกะโหลกทั้งหมด 23 จุด
                        </button>{' '}
                        ที่แถบด้านซ้ายได้เลยครับ
                      </div>
                    )}
                  </>
                )}

                {studySection === 'clinical' && (
                  <>
                    <section className="callout-box emerald">
                      <div className="cb-head">
                        <CheckCircle2 size={15} /> วิธีดูแยกซ้าย-ขวา (Lab Siding Tips)
                      </div>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.sidingTipsTh}</p>}
                      {lang !== 'th' && <p className="read-p-en">{selectedBone.sidingTipsEn}</p>}
                    </section>

                    <section className="callout-box amber">
                      <div className="cb-head">
                        <Stethoscope size={15} /> ความสำคัญทางคลินิก &amp; ภาพรังสี (Clinical Pearls)
                      </div>
                      {lang !== 'en' && <p className="read-p-th">{selectedBone.clinicalTh}</p>}
                      {lang !== 'th' && <p className="read-p-en">{selectedBone.clinicalEn}</p>}
                    </section>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </aside>
      )}

      {/* ACTIVE STATUS TOAST (QUIZ / SAGITTAL) */}
      {(quizPickMode || sagittalCut) && (
        <div className="center-status-pill">
          {quizPickMode
            ? '🎯 โหมดสอบกริ๊ง 3D — คลิกเลือกกระดูกคำตอบบนกะโหลก'
            : '🔪 Sagittal CT Cutaway — ส่องโพรงสมอง, Frontal sinus & Nasal conchae'}
        </div>
      )}

      {/* FLOATING BOTTOM CAMERA DOCK */}
      <nav className="hud-bottom glass-pill">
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
        <button className="cam-btn reset" onClick={resetAll} title="รีเซ็ตมุมกล้องและชิ้นส่วนทั้งหมด">
          <RotateCcw size={13} /> Reset
        </button>
      </nav>
    </div>
  );
}
