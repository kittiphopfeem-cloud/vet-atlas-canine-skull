import React, { useState } from 'react';
import { Sparkles, Send, KeyRound, Bot, User } from 'lucide-react';
import { SKULL_BONES } from '../data/canineSkullData';

function generateOfflineVetAnswer(question, bone, isEn) {
  const q = question.toLowerCase();
  const name = bone
    ? isEn
      ? `${bone.en} (${bone.latin})`
      : `${bone.th} (${bone.en} / ${bone.latin})`
    : isEn
      ? 'Canine Skull'
      : 'กะโหลกศีรษะสุนัข';

  if (q.includes('ซ้าย') || q.includes('ขวา') || q.includes('siding') || q.includes('orientation')) {
    if (bone) {
      return isEn
        ? `Laboratory Siding & Orientation — ${name}\n\n${bone.sidingTipsEn}`
        : `เกณฑ์การจำแนกทิศทางและซ้าย-ขวาของ ${name}\n\n• ภาษาไทย: ${bone.sidingTipsTh}\n• English: ${bone.sidingTipsEn}`;
    }
  }

  if (q.includes('รู') || q.includes('foramen') || q.includes('foramina') || q.includes('ประสาท') || q.includes('nerve')) {
    if (bone && bone.foramina?.length) {
      const list = bone.foramina.map((f) => `• ${f.name} → ${f.passes}`).join('\n');
      return isEn
        ? `Foramina & Transmitted Structures — ${name}\n\n${list}`
        : `รูเปิดและโครงสร้างที่ลอดผ่านของ ${name}\n\n${list}`;
    }
    return isEn
      ? `Key Canine Cranial Foramina:\n• Infraorbital foramen (Maxilla): Infraorbital n. (CN V2)\n• Optic canal (Presphenoid): Optic n. (CN II)\n• Orbital fissure: CN III, IV, VI, V1\n• Rostral alar foramen: Maxillary a. & CN V2\n• Oval foramen (Basisphenoid): Mandibular n. (CN V3)\n• Stylomastoid foramen (Temporal): Facial n. (CN VII)\n• Hypoglossal canal (Occipital): Hypoglossal n. (CN XII)`
      : `รูเปิดสำคัญบนกะโหลกศีรษะสุนัข:\n• Infraorbital foramen (Maxilla): เส้นประสาท CN V2 (เหนือฟัน P3)\n• Optic canal (Presphenoid): เส้นประสาทตา CN II\n• Orbital fissure: CN III, IV, VI และ V1\n• Rostral alar foramen: Maxillary a. และ CN V2\n• Oval foramen (Basisphenoid): เส้นประสาท CN V3\n• Stylomastoid foramen (Temporal): เส้นประสาทใบหน้า CN VII\n• Hypoglossal canal (Occipital): เส้นประสาทใต้ลิ้น CN XII`;
  }

  if (q.includes('คลินิก') || q.includes('clinical') || q.includes('x-ray') || q.includes('block')) {
    if (bone) {
      return isEn
        ? `Clinical & Radiographic Significance — ${name}\n\n${bone.clinicalEn}`
        : `ความสำคัญทางคลินิกและภาพรังสีวินิจฉัยของ ${name}\n\n${bone.clinicalTh}`;
    }
  }

  if (q.includes('ฟัน') || q.includes('สูตร') || q.includes('carnassial') || q.includes('dental') || q.includes('teeth')) {
    return isEn
      ? `Canine Dental Formula (Miller's p. 219):\n• Permanent (42 teeth): 2 × (I 3/3, C 1/1, P 4/4, M 2/3)\n• Deciduous (28 teeth): 2 × (i 3/3, c 1/1, p 3/3)\n• Carnassial (sectorial) teeth: Maxillary P4 (3 roots) & Mandibular M1 (2 roots).`
      : `สูตรฟันสุนัขตามตำรา Miller’s (หน้า 219):\n• ฟันถาวร (42 ซี่): 2 × (I 3/3, C 1/1, P 4/4, M 2/3)\n• ฟันน้ำนม (28 ซี่): 2 × (i 3/3, c 1/1, p 3/3)\n• ฟันตัดฉีกเนื้อ (Carnassial teeth): ฟันกรามน้อยบนซี่ที่ 4 (Upper P4 — 3 ราก) และฟันกรามล่างซี่ที่ 1 (Lower M1 — 2 ราก)`;
  }

  if (bone) {
    const lms = bone.landmarks.map((l) => `• ${l.en} (${l.th}): ${l.note}`).join('\n');
    return isEn
      ? `Anatomical Summary — ${name}\n\n${bone.summaryEn}\n\nArticulations: ${bone.articulations.join(', ')}`
      : `สรุปลักษณะทางกายวิภาคของ ${name}\n\n${bone.summaryTh}\n\nจุดสังเกตสำคัญ:\n${lms}\n\nการเชื่อมต่อ: ${bone.articulations.join(', ')}`;
  }

  return isEn
    ? 'Select any cranial bone on the 3D model to ask about osteological landmarks, foramina, siting criteria, or clinical correlations.'
    : 'กรุณาเลือกกระดูกบนโมเดล 3 มิติ เพื่อสอบถามข้อมูลทางกายวิภาคศาสตร์ รูเปิดเส้นประสาท เกณฑ์การจำแนกซ้าย-ขวา หรือความสำคัญทางคลินิก';
}

export default function VetAiTutor({ lang, selectedBoneId }) {
  const isEn = lang === 'en';
  const bone = selectedBoneId ? SKULL_BONES[selectedBoneId] : null;
  const [apiKey, setApiKey] = useState('');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const welcomeMsg = isEn
    ? 'Welcome to the Veterinary Osteology Assistant. Select any bone on the 3D cranium to inquire about landmarks, foramina, dental formulas, or clinical significance.'
    : 'ยินดีต้อนรับสู่ผู้ช่วยศึกษากายวิภาคศาสตร์สัตวแพทย์ ท่านสามารถคลิกเลือกกระดูกบนโมเดล 3 มิติ เพื่อสอบถามเกี่ยวกับจุดสังเกตกระดูก รูเปิดเส้นประสาท สูตรฟัน หรือความสำคัญทางคลินิก';
  const [messages, setMessages] = useState([]);
  const displayMessages = messages.length > 0 ? messages : [{ role: 'assistant', text: welcomeMsg }];

  const ask = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');

    if (apiKey.trim()) {
      setLoading(true);
      try {
        const ctx = bone
          ? `Currently selected canine skull bone: ${bone.en} (${bone.th}, NAV: ${bone.latin}). Summary: ${bone.summaryEn}`
          : 'Currently viewing full Canine Skull.';
        const langDirective = isEn
          ? 'Respond in formal academic veterinary English.'
          : 'Respond in formal academic Thai veterinary terminology paired with standard English/Latin NAV terms.';
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            apiKey.trim()
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `You are a Professor of Veterinary Anatomy (aligned with Miller's Anatomy of the Dog and NAV). ${langDirective}\n\nContext: ${ctx}\n\nQuestion: ${trimmed}`,
                    },
                  ],
                },
              ],
            }),
          }
        );
        const data = await res.json();
        const reply =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ||
          generateOfflineVetAnswer(trimmed, bone, isEn);
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: generateOfflineVetAnswer(trimmed, bone, isEn) },
        ]);
      } finally {
        setLoading(false);
      }
    } else {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: generateOfflineVetAnswer(trimmed, bone, isEn) },
      ]);
    }
  };

  const quickPrompts = isEn
    ? [
        bone ? `Anatomical summary of ${bone.en}` : 'Canine dental formula & carnassial teeth',
        bone ? `Siding criteria for ${bone.en}` : 'Major cranial foramina & nerves',
        bone ? `Clinical significance of ${bone.en}` : 'Orbital foramina sequence',
      ]
    : [
        bone ? `สรุปลักษณะทางกายวิภาคของ ${bone.en}` : 'สูตรฟันสุนัขและฟันตัดฉีกเนื้อ',
        bone ? `เกณฑ์การจำแนกซ้าย-ขวาของ ${bone.en}` : 'รูเปิดและเส้นประสาทสมองที่สำคัญ',
        bone ? `ความสำคัญทางคลินิกของ ${bone.en}` : 'ลำดับรูเปิดท้ายเบ้าตา',
      ];

  return (
    <div className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <Sparkles size={16} />
          <span>{isEn ? 'Anatomy Assistant' : 'ผู้ช่วยศึกษากายวิภาคศาสตร์'}</span>
          <span className="badge-soft">{apiKey ? 'Gemini API' : 'Reference DB'}</span>
        </div>
        <button
          className={`icon-btn-sm ${showKeyBox ? 'active' : ''}`}
          onClick={() => setShowKeyBox((v) => !v)}
          title="Gemini API Key (Optional)"
        >
          <KeyRound size={14} />
        </button>
      </div>

      {showKeyBox && (
        <div className="api-key-box">
          <label>Gemini API Key (Optional)</label>
          <input
            type="password"
            placeholder="AIzaSy..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </div>
      )}

      {bone && (
        <div className="ai-context-pill">
          {isEn ? 'Focused Structure: ' : 'โครงสร้างที่เลือก: '}
          <strong>{isEn ? bone.en : `${bone.th} (${bone.en})`}</strong>
        </div>
      )}

      <div className="ai-messages">
        {displayMessages.map((m, idx) => (
          <div key={idx} className={`ai-msg ${m.role}`}>
            <div className="ai-msg-icon">
              {m.role === 'assistant' ? <Bot size={14} /> : <User size={14} />}
            </div>
            <div className="ai-msg-body">
              {m.text.split('\n').map((line, i) => (
                <p key={i}>{line || '\u00A0'}</p>
              ))}
            </div>
          </div>
        ))}
        {loading && (
          <div className="ai-loading">
            {isEn ? 'Analyzing anatomical reference...' : 'กำลังประมวลผลข้อมูลทางกายวิภาคศาสตร์...'}
          </div>
        )}
      </div>

      <div className="ai-quick-chips">
        {quickPrompts.map((qp, i) => (
          <button key={i} className="chip-btn" onClick={() => ask(qp)}>
            {qp}
          </button>
        ))}
      </div>

      <form
        className="ai-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          type="text"
          placeholder={
            isEn
              ? 'Ask about landmarks, foramina, dental roots...'
              : 'สอบถามเกี่ยวกับปุ่มกระดูก รูเปิด เส้นประสาท หรือสูตรฟัน...'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="send-btn" disabled={loading}>
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
