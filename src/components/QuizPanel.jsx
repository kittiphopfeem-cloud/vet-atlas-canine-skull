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

  const isEn = lang === 'en';
  const q = QUIZ_QUESTIONS[quizIndex];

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
        <h3>{isEn ? 'Practical Assessment Summary' : 'สรุปผลการทดสอบภาคปฏิบัติ'}</h3>
        <div className="quiz-score-big">
          {score} / {QUIZ_QUESTIONS.length} <span>({pct}%)</span>
        </div>
        <p className="quiz-summary-text">
          {isEn
            ? pct >= 80
              ? 'Excellent mastery of canine cranial osteology and neurovascular foramina.'
              : 'Review the osteological landmarks and foramina tables in Study Mode, then retry.'
            : pct >= 80
              ? 'ผลการทดสอบอยู่ในเกณฑ์ดีเยี่ยม มีความแม่นยำในโครงสร้างกะโหลกศีรษะและรูเปิดของเส้นประสาทสมอง'
              : 'แนะนำให้ทบทวนตำแหน่งปุ่มกระดูกและรูเปิดสำคัญเพิ่มเติมในโหมดเนื้อหา แล้วทำแบบทดสอบใหม่อีกครั้ง'}
        </p>
        <button className="primary-btn" onClick={restart}>
          <RotateCcw size={15} /> {isEn ? 'Restart Assessment' : 'เริ่มทำแบบทดสอบใหม่'}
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
          {isEn ? `Question ${quizIndex + 1} of ${QUIZ_QUESTIONS.length}` : `ข้อที่ ${quizIndex + 1} / ${QUIZ_QUESTIONS.length}`}
        </span>
        <span className={`quiz-timer ${timeLeft <= 10 ? 'urgent' : ''}`}>
          <Timer size={14} /> {timeLeft}s
        </span>
        <span className="quiz-score-pill">
          {isEn ? `Score: ${score}` : `คะแนน: ${score}`}
        </span>
      </div>

      <div className="quiz-type-badge">
        {q.type === 'pick3d' ? (
          <>
            <MousePointerClick size={14} />{' '}
            {isEn ? '3D Identification Practical' : 'แบบทดสอบชี้ตำแหน่งบนโมเดล 3 มิติ'}
          </>
        ) : (
          <>{isEn ? 'Veterinary Osteology MCQ' : 'แบบทดสอบปรนัยกายวิภาคศาสตร์สัตวแพทย์'}</>
        )}
      </div>

      <div className="quiz-question-card">
        {lang !== 'en' && <p className="quiz-q-th">{q.promptTh}</p>}
        {lang !== 'th' && <p className="quiz-q-en">{q.promptEn}</p>}
      </div>

      {q.type === 'pick3d' && !answered && (
        <div className="quiz-pick-hint">
          {isEn
            ? 'Rotate the 3D cranium and select the target bone directly. Labels are automatically hidden during assessment.'
            : 'หมุนสำรวจโมเดลกะโหลก 3 มิติ แล้วคลิกเลือกชิ้นกระดูกที่เป็นคำตอบ (ระบบซ่อนป้ายกำกับอัตโนมัติระหว่างการทดสอบ)'}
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
            <strong>
              {isEn
                ? isCorrect ? 'Correct' : 'Incorrect'
                : isCorrect ? 'คำตอบถูกต้อง' : 'คำตอบยังไม่ถูกต้อง'}
            </strong>
          </div>
          {q.type === 'pick3d' && targetBone && (
            <p className="quiz-answer-line">
              {pickedBone && !isCorrect && (
                <>
                  {isEn ? 'Selected: ' : 'ตำแหน่งที่เลือก: '}
                  <strong>{isEn ? pickedBone.en : `${pickedBone.th} (${pickedBone.en})`}</strong>
                  <br />
                </>
              )}
              {isEn ? 'Correct structure: ' : 'คำตอบที่ถูกต้อง: '}
              <strong>
                {isEn ? targetBone.en : `${targetBone.th} (${targetBone.en})`}
              </strong>{' '}
              (<em>{targetBone.latin}</em>)
            </p>
          )}
          <p className="quiz-exp">{isEn ? (q.explanationEn || q.explanationTh) : q.explanationTh}</p>
          <div className="quiz-next-row">
            {targetBone && (
              <button className="ghost-btn" onClick={() => onFocusBone(targetBone.id)}>
                {isEn ? 'Focus Answer' : 'ซูมดูตำแหน่ง'}
              </button>
            )}
            <button className="primary-btn" onClick={nextQuestion}>
              {quizIndex + 1 >= QUIZ_QUESTIONS.length
                ? isEn ? 'View Summary' : 'สรุปผลคะแนน'
                : isEn ? 'Next Question →' : 'ข้อถัดไป →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
