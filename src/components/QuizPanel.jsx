import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, RotateCcw, Timer, MousePointerClick } from 'lucide-react';
import { QUIZ_QUESTIONS, SKULL_BONES } from '../data/canineSkullData';

export default function QuizPanel({
  lang,
  quizIndex,
  setQuizIndex,
  lastPickedBoneId,
  onClearPickedBone,
  onFocusBone,
}) {
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [selectedMcq, setSelectedMcq] = useState(null);
  const [timeLeft, setTimeLeft] = useState(45);
  const [finished, setFinished] = useState(false);

  const q = QUIZ_QUESTIONS[quizIndex];

  // Countdown timer like real veterinary Bell-Ringer exam!
  useEffect(() => {
    if (answered || finished) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setAnswered(true);
          setIsCorrect(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [answered, finished, quizIndex]);

  // Handle 3D bone pick answer
  useEffect(() => {
    if (!q || q.type !== 'pick3d' || answered || !lastPickedBoneId) return;
    const ok = lastPickedBoneId === q.targetBoneId;
    setIsCorrect(ok);
    setAnswered(true);
    if (ok) setScore((s) => s + 1);
  }, [lastPickedBoneId, q, answered]);

  const handleMcqAnswer = (idx) => {
    if (answered) return;
    setSelectedMcq(idx);
    const ok = idx === q.correctIndex;
    setIsCorrect(ok);
    setAnswered(true);
    if (ok) setScore((s) => s + 1);
    if (q.highlightBoneId) onFocusBone(q.highlightBoneId);
  };

  const nextQuestion = () => {
    onClearPickedBone();
    setAnswered(false);
    setIsCorrect(false);
    setSelectedMcq(null);
    setTimeLeft(45);
    if (quizIndex + 1 >= QUIZ_QUESTIONS.length) {
      setFinished(true);
    } else {
      setQuizIndex(quizIndex + 1);
    }
  };

  const restart = () => {
    onClearPickedBone();
    setScore(0);
    setQuizIndex(0);
    setAnswered(false);
    setIsCorrect(false);
    setSelectedMcq(null);
    setTimeLeft(45);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((score / QUIZ_QUESTIONS.length) * 100);
    return (
      <div className="quiz-panel finished">
        <Award size={44} className="quiz-trophy" />
        <h3>สรุปคะแนนสอบกริ๊ง (Bell-Ringer)</h3>
        <div className="quiz-score-big">
          {score} / {QUIZ_QUESTIONS.length} <span>({pct}%)</span>
        </div>
        <p className="quiz-summary-text">
          {pct >= 80
            ? 'เยี่ยมมาก! แม่น Canine Skull Osteology พร้อมเข้าห้องสอบแล็บแล้วครับ'
            : 'ดีมากครับ ลองทบทวนปุ่มกระดูกและรูเปิด Foramina ในโหมด Explore แล้วมาลองใหม่!'}
        </p>
        <button className="primary-btn" onClick={restart}>
          <RotateCcw size={15} /> ทำข้อสอบใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  const targetBone = q.targetBoneId ? SKULL_BONES[q.targetBoneId] : null;
  const pickedBone = lastPickedBoneId ? SKULL_BONES[lastPickedBoneId] : null;

  return (
    <div className="quiz-panel">
      <div className="quiz-top-bar">
        <span className="quiz-progress">
          ข้อที่ {quizIndex + 1} / {QUIZ_QUESTIONS.length}
        </span>
        <span className={`quiz-timer ${timeLeft <= 10 ? 'urgent' : ''}`}>
          <Timer size={14} /> {timeLeft}s
        </span>
        <span className="quiz-score-pill">คะแนน: {score}</span>
      </div>

      <div className="quiz-type-badge">
        {q.type === 'pick3d' ? (
          <>
            <MousePointerClick size={14} /> โหมด 3D Bell-Ringer — คลิกชี้บนกะโหลก 3 มิติ
          </>
        ) : (
          <>📝 โหมดปรนัยสัตวแพทย์ (Vet MCQ)</>
        )}
      </div>

      <div className="quiz-question-card">
        {lang !== 'en' && <p className="quiz-q-th">{q.promptTh}</p>}
        {lang !== 'th' && <p className="quiz-q-en">{q.promptEn}</p>}
      </div>

      {q.type === 'pick3d' && !answered && (
        <div className="quiz-pick-hint">
          หมุนโมเดล 3D ด้านซ้ายแล้ว <strong>คลิกที่ชิ้นกระดูกคำตอบ</strong> ได้เลย (ป้ายชื่อถูกซ่อนอัตโนมัติระหว่างสอบ)
        </div>
      )}

      {q.type === 'mcq' && (
        <div className="quiz-options">
          {q.options.map((opt, idx) => {
            let cls = 'quiz-opt-btn';
            if (answered) {
              if (idx === q.correctIndex) cls += ' correct';
              else if (idx === selectedMcq) cls += ' wrong';
            }
            return (
              <button key={idx} className={cls} onClick={() => handleMcqAnswer(idx)}>
                <span className="opt-letter">{String.fromCharCode(65 + idx)}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      )}

      {answered && (
        <div className={`quiz-feedback ${isCorrect ? 'ok' : 'fail'}`}>
          <div className="quiz-feedback-head">
            {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <strong>{isCorrect ? 'ถูกต้อง! (Correct)' : 'ยังไม่ถูก (Incorrect)'}</strong>
          </div>
          {q.type === 'pick3d' && targetBone && (
            <p className="quiz-answer-line">
              {pickedBone && !isCorrect && (
                <>
                  คุณคลิก: <strong>{pickedBone.en}</strong> ({pickedBone.th})<br />
                </>
              )}
              คำตอบที่ถูก: <strong>{targetBone.en}</strong> ({targetBone.th} / <em>{targetBone.latin}</em>)
            </p>
          )}
          <p className="quiz-exp">{q.explanationTh}</p>
          <div className="quiz-next-row">
            {targetBone && (
              <button className="ghost-btn" onClick={() => onFocusBone(targetBone.id)}>
                ซูมดูคำตอบ
              </button>
            )}
            <button className="primary-btn" onClick={nextQuestion}>
              {quizIndex + 1 >= QUIZ_QUESTIONS.length ? 'ดูสรุปคะแนน' : 'ข้อถัดไป →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
