import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Timer,
  Crosshair,
  Flame,
  LogOut,
} from 'lucide-react';
import { SKULL_BONES, SKULL_FORAMINA, SKULL_LANDMARKS } from '../data/canineSkullData';

// 14 bones that exist as distinct segmented 3D meshes on the Unified Canine Skull
const MESH_BONE_IDS = [
  'maxilla',
  'incisive',
  'nasal',
  'frontal',
  'parietal',
  'occipital',
  'temporal',
  'zygomatic',
  'palatine',
  'pterygoid',
  'vomer',
  'basisphenoid',
  'presphenoid',
  'mandible',
];

const EXAM_FORAMEN_IDS = [
  'f_infraorbital',
  'f_mental_middle',
  'f_mandibular',
  'f_major_palatine',
  'f_maxillary',
  'f_sphenopalatine',
  'f_optic_canal',
  'f_orbital_fissure',
  'f_rostral_alar',
  'f_oval',
  'f_foramen_lacerum',
  'f_stylomastoid',
  'f_acoustic_meatus',
  'f_jugular',
  'f_hypoglossal',
  'f_foramen_magnum',
];

const EXAM_LANDMARK_IDS = [
  'lm_tympanic_bulla',
  'lm_coronoid',
  'lm_condylar',
  'lm_angular',
  'lm_paracondylar',
  'lm_zygomatic_arch',
  'lm_carnassial_upper',
  'lm_sagittal_crest',
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatLabel(item, lang) {
  if (lang === 'en') return item.en;
  if (lang === 'th') return item.th;
  return `${item.en} (${item.th})`;
}

function buildRandomExamDeck(totalStations = 10) {
  const bonePool = shuffleArray(MESH_BONE_IDS).slice(0, 4).map((boneId) => {
    const b = SKULL_BONES[boneId];
    const distractors = shuffleArray(MESH_BONE_IDS.filter((id) => id !== boneId))
      .slice(0, 3)
      .map((id) => SKULL_BONES[id]);
    const choices = shuffleArray([b, ...distractors]);
    return {
      kind: 'bone',
      id: `bone_${boneId}`,
      boneId,
      cameraView: b.cameraView,
      region: b.region,
      promptEn: 'Identify the highlighted cranial/mandibular bone on the 3D skull:',
      promptTh: 'ระบุชื่อชิ้นกระดูกที่กำลังไฮไลต์อยู่บนโมเดลกะโหลก 3 มิติ:',
      choices,
      correctId: b.id,
      explanationEn: `${b.en} (${b.latin}) — ${b.clinicalEn}`,
      explanationTh: `${b.th} (${b.en}) — ${b.clinicalTh}`,
    };
  });

  const foramenPool = shuffleArray(EXAM_FORAMEN_IDS)
    .slice(0, 4)
    .map((fid, idx) => {
      const f = SKULL_FORAMINA.find((x) => x.id === fid) || SKULL_FORAMINA[0];
      const askNerve = idx % 2 === 1;
      const otherForamina = shuffleArray(
        SKULL_FORAMINA.filter((x) => x.id !== f.id && x.passes !== f.passes)
      ).slice(0, 3);

      if (askNerve) {
        const choices = shuffleArray([f, ...otherForamina]).map((item) => ({
          id: item.id,
          en: item.passes,
          th: item.passes,
        }));
        return {
          kind: 'foramen',
          id: `foramen_nerve_${f.id}`,
          foramenId: f.id,
          boneId: f.boneId,
          pos: f.pos,
          attachedToJaw: f.attachedToJaw,
          region: f.region,
          cameraView: f.cameraView,
          promptEn: `Which neurovascular structure(s) pass through the marked opening (?) — ${f.en}?`,
          promptTh: `โครงสร้างประสาทและหลอดเลือดใดลอดผ่านรูเปิดที่มีเครื่องหมาย (?) — ${f.en} (${f.th})?`,
          choices,
          correctId: f.id,
          explanationEn: `${f.en}: transmits ${f.passes}. ${f.clinicalEn || ''}`,
          explanationTh: `${f.en} (${f.th}): ทางผ่านของ ${f.passes} · ${f.clinicalTh || ''}`,
        };
      }

      const choices = shuffleArray([f, ...otherForamina]);
      return {
        kind: 'foramen',
        id: `foramen_id_${f.id}`,
        foramenId: f.id,
        boneId: f.boneId,
        pos: f.pos,
        attachedToJaw: f.attachedToJaw,
        region: f.region,
        cameraView: f.cameraView,
        promptEn: 'Identify the foramen or canal indicated by the pulsing (?) marker:',
        promptTh: 'ระบุชื่อรูเปิด (Foramen / Canal) ที่ชี้ด้วยหมุดเครื่องหมาย (?) บนกะโหลก:',
        choices,
        correctId: f.id,
        explanationEn: `${f.en} (${f.latin}) — Transmits: ${f.passes}. ${f.clinicalEn || ''}`,
        explanationTh: `${f.en} (${f.th}) — ทางผ่าน: ${f.passes} · ${f.clinicalTh || ''}`,
      };
    });

  const landmarkPool = shuffleArray(EXAM_LANDMARK_IDS)
    .slice(0, 2)
    .map((lid) => {
      const lm = SKULL_LANDMARKS.find((x) => x.id === lid) || SKULL_LANDMARKS[0];
      const distractors = shuffleArray(SKULL_LANDMARKS.filter((x) => x.id !== lm.id)).slice(0, 3);
      const choices = shuffleArray([lm, ...distractors]);
      return {
        kind: 'landmark',
        id: `lm_${lm.id}`,
        landmarkId: lm.id,
        boneId: lm.boneId,
        pos: lm.pos,
        attachedToJaw: lm.attachedToJaw,
        region: lm.group,
        cameraView: lm.cameraView,
        promptEn: 'Identify the osteological landmark or process marked with (?) on the skull:',
        promptTh: 'ระบุชื่อปุ่มกระดูกหรือโครงสร้างสำคัญที่ชี้ด้วยหมุด (?) บนกะโหลก:',
        choices,
        correctId: lm.id,
        explanationEn: `${lm.en} — ${lm.structures || ''}. ${lm.clinicalEn || ''}`,
        explanationTh: `${lm.en} (${lm.th}) — ${lm.clinicalTh || ''}`,
      };
    });

  return shuffleArray([...bonePool, ...foramenPool, ...landmarkPool]).slice(0, totalStations);
}

const STATION_SECONDS = 30;

export default function QuizPanel({ lang, onFocusStation, onExitQuiz }) {
  const [deck, setDeck] = useState(() => buildRandomExamDeck(10));
  const [stationIdx, setStationIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState(null);
  const [timeLeft, setTimeLeft] = useState(STATION_SECONDS);
  const [finished, setFinished] = useState(false);

  const isEn = lang === 'en';
  const station = useMemo(() => deck[stationIdx] || null, [deck, stationIdx]);

  // Focus camera & 3D visibility whenever station changes
  useEffect(() => {
    if (!finished && station && onFocusStation) {
      onFocusStation(station);
    }
  }, [station, finished, onFocusStation]);

  // 30-second Bell-Ringer Countdown Timer
  useEffect(() => {
    if (answered || finished || !station) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setAnswered(true);
          setTimedOut(true);
          setIsCorrect(false);
          setStreak(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [answered, finished, station]);

  const handleSelectChoice = (choiceId) => {
    if (answered || !station) return;
    setSelectedChoiceId(choiceId);
    const ok = choiceId === station.correctId;
    setIsCorrect(ok);
    setTimedOut(false);
    setAnswered(true);
    if (ok) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const nextStation = () => {
    setAnswered(false);
    setTimedOut(false);
    setIsCorrect(false);
    setSelectedChoiceId(null);
    setTimeLeft(STATION_SECONDS);
    if (stationIdx + 1 >= deck.length) {
      setFinished(true);
      onFocusStation?.(null);
    } else {
      setStationIdx((i) => i + 1);
    }
  };

  const startNewRandomExam = useCallback(() => {
    const newDeck = buildRandomExamDeck(10);
    setDeck(newDeck);
    setStationIdx(0);
    setScore(0);
    setStreak(0);
    setAnswered(false);
    setTimedOut(false);
    setIsCorrect(false);
    setSelectedChoiceId(null);
    setTimeLeft(STATION_SECONDS);
    setFinished(false);
  }, []);

  if (finished) {
    const pct = Math.round((score / deck.length) * 100);
    return (
      <div className="quiz-panel finished">
        <Award size={44} className="quiz-trophy" />
        <h3>
          {isEn ? 'Lab Bell-Ringer Exam Complete' : 'สรุปผลคะแนนโหมดสอบกริ๊ง (Lab Exam)'}
        </h3>
        <div className="quiz-score-big">
          {score} / {deck.length} <span>({pct}%)</span>
        </div>
        <p className="quiz-summary-text">
          {isEn
            ? pct >= 80
              ? 'Outstanding clinical & osteological accuracy under 30-second lab station timing!'
              : 'Review missed bones and neurovascular foramina in Study Mode, or spin a fresh randomized 10-station exam.'
            : pct >= 80
              ? 'แม่นยำระดับดีเยี่ยม! ทันเวลาสถานีละ 30 วินาทีตามมาตรฐานสอบกริ๊งกายวิภาคศาสตร์สัตวแพทย์'
              : 'แนะนำทบทวนรูเปิดและปุ่มกระดูกเพิ่มเติม หรือกดสุ่มชุดข้อสอบกริ๊งรอบใหม่ได้เลย'}
        </p>
        <div className="quiz-next-row" style={{ width: '100%' }}>
          {onExitQuiz && (
            <button className="ghost-btn" onClick={onExitQuiz}>
              <LogOut size={14} /> {isEn ? 'Exit Quiz' : 'ออกจากโหมดสอบ'}
            </button>
          )}
          <button className="primary-btn" onClick={startNewRandomExam}>
            <RotateCcw size={15} />{' '}
            {isEn ? 'New Random 10 Stations' : 'สุ่มสอบกริ๊งชุดใหม่ (10 สถานี)'}
          </button>
        </div>
      </div>
    );
  }

  if (!station) return null;

  const timerPct = Math.max(0, (timeLeft / STATION_SECONDS) * 100);

  return (
    <div className="quiz-panel">
      <div className="quiz-top-bar">
        <span className="quiz-progress">
          {isEn
            ? `Station ${stationIdx + 1} / ${deck.length}`
            : `สถานีที่ ${stationIdx + 1} / ${deck.length}`}
        </span>
        <span className={`quiz-timer ${timeLeft <= 8 ? 'urgent' : ''}`}>
          <Timer size={14} /> {timeLeft}s
        </span>
        <span className="quiz-score-pill">
          {isEn ? `Score: ${score}` : `คะแนน: ${score}`}
          {streak >= 2 && (
            <span className="quiz-streak">
              <Flame size={12} /> {streak}
            </span>
          )}
        </span>
      </div>

      {/* 30-Second Visual Countdown Bar */}
      <div className="quiz-timer-track">
        <div
          className={`quiz-timer-fill ${timeLeft <= 8 ? 'urgent' : ''}`}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      <div className="quiz-station-actions">
        <span className="quiz-type-badge">
          {station.kind === 'bone'
            ? isEn
              ? 'Highlighted Bone Station'
              : 'สถานีชี้ชิ้นกระดูก (ไฮไลต์สีส้ม)'
            : station.kind === 'foramen'
              ? isEn
                ? 'Foramen & Nerve Station (?)'
                : 'สถานีรูเปิดและเส้นประสาท (?)'
              : isEn
                ? 'Osteological Landmark Station (?)'
                : 'สถานีปุ่มกระดูกสำคัญ (?)'}
        </span>

        <button
          className="quiz-refocus-btn"
          onClick={() => onFocusStation?.(station)}
          title={isEn ? 'Re-focus camera on station' : 'ซูมกล้องไปที่จุดคำถามอีกครั้ง'}
        >
          <Crosshair size={12} /> {isEn ? 'Re-focus' : 'ซูมจุดถาม'}
        </button>
      </div>

      <div className="quiz-question-card">
        {lang !== 'en' && <p className="quiz-q-th">{station.promptTh}</p>}
        {lang !== 'th' && <p className="quiz-q-en">{station.promptEn}</p>}
      </div>

      <div className="quiz-options">
        {station.choices.map((choice, idx) => {
          let cls = 'quiz-opt-btn';
          if (answered) {
            if (choice.id === station.correctId) cls += ' correct';
            else if (choice.id === selectedChoiceId) cls += ' wrong';
          }
          return (
            <button
              key={choice.id}
              className={cls}
              onClick={() => handleSelectChoice(choice.id)}
              disabled={answered}
            >
              <span className="opt-letter">{String.fromCharCode(65 + idx)}</span>
              <span>{formatLabel(choice, lang)}</span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={`quiz-feedback ${isCorrect ? 'ok' : 'fail'}`}>
          <div className="quiz-feedback-head">
            {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <strong>
              {timedOut
                ? isEn
                  ? "Time's Up! (30s Bell)"
                  : 'หมดเวลา 30 วินาที! (กริ๊งเปลี่ยนสถานี)'
                : isCorrect
                  ? isEn
                    ? 'Correct!'
                    : 'ถูกต้อง!'
                  : isEn
                    ? 'Incorrect'
                    : 'ยังไม่ถูกต้อง'}
            </strong>
          </div>

          <p className="quiz-exp">
            {isEn ? station.explanationEn : station.explanationTh}
          </p>
          {lang === 'both' && <p className="quiz-exp en-sub">{station.explanationEn}</p>}

          <div className="quiz-next-row">
            <button className="ghost-btn" onClick={startNewRandomExam}>
              <RotateCcw size={13} /> {isEn ? 'Reshuffle' : 'สุ่มชุดใหม่'}
            </button>
            <button className="primary-btn" onClick={nextStation}>
              {stationIdx + 1 >= deck.length
                ? isEn
                  ? 'View Final Score'
                  : 'ดูสรุปคะแนน'
                : isEn
                  ? 'Next Station (30s) →'
                  : 'สถานีถัดไป (30 วิ) →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
