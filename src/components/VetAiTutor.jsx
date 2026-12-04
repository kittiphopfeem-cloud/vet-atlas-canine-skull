import React, { useState } from 'react';
import { Sparkles, Send, KeyRound, Bot, User } from 'lucide-react';
import { SKULL_BONES } from '../data/canineSkullData';

function generateOfflineVetAnswer(question, bone) {
  const q = question.toLowerCase();
  const name = bone ? `${bone.en} (${bone.th} / ${bone.latin})` : 'Canine Skull (กะโหลกสุนัข)';

  if (q.includes('ซ้าย') || q.includes('ขวา') || q.includes('siding') || q.includes('แยกข้าง')) {
    if (bone) {
      return `🦴 **เทคนิคดูแยกข้าง / ทิศทางของ ${name}**\n\n• **ภาษาไทย:** ${bone.sidingTipsTh}\n• **EN:** ${bone.sidingTipsEn}\n\n💡 *Tip สอบแล็บ:* ลองกดปุ่ม **Isolate** ด้านบนเพื่อแยกกระดูกชิ้นนี้ออกมาหมุนดูเดี่ยวๆ 360° เหมือนหยิบกระดูกจริงในห้องแล็บครับ`;
    }
  }

  if (q.includes('รู') || q.includes('foramen') || q.includes('foramina') || q.includes('ประสาท') || q.includes('nerve')) {
    if (bone && bone.foramina?.length) {
      const list = bone.foramina.map((f) => `• **${f.name}** → ${f.passes}`).join('\n');
      return `🧠 **รูเปิดและเส้นประสาท/หลอดเลือดที่ลอดผ่าน ${name}**\n\n${list}\n\n📌 *จุดออกสอบบ่อย:* จำคู่ **Infraorbital foramen** (CN V2, เหนือ P3) และลำดับรูในเบ้าตา **Ethmoidal → Optic canal → Orbital fissure → Rostral alar foramen**`;
    }
    return `🧠 **รูเปิดสำคัญบนกะโหลกสุนัขที่ออกสอบบ่อย:**\n• **Infraorbital foramen (Maxilla):** CN V2 (จุดฉีดยาชาฟันบน เหนือ P3)\n• **Mental foramina (Mandible):** Mental nerves (CN V3)\n• **Foramen magnum (Occipital):** Spinal cord, CN XI\n• **Stylomastoid foramen (Temporal):** Facial nerve (CN VII — ระวังตอนผ่าตัดหู!)\n• **Optic canal (Presphenoid):** CN II\n• **Oval foramen (Basisphenoid):** CN V3`;
  }

  if (q.includes('คลินิก') || q.includes('clinical') || q.includes('โรค') || q.includes('x-ray') || q.includes('ยาชา')) {
    if (bone) {
      return `🩺 **ความสำคัญทางคลินิกของ ${name}**\n\n${bone.clinicalTh}\n\n*(EN: ${bone.clinicalEn})*`;
    }
  }

  if (q.includes('ฟัน') || q.includes('สูตร') || q.includes('carnassial') || q.includes('teeth')) {
    return `🦷 **สูตรฟันสุนัข (Canine Dental Formula) — ออกสอบแทบทุกปี!**\n\n• **ฟันถาวร (42 ซี่):** \`2 × (I 3/3, C 1/1, P 4/4, M 2/3)\`\n• **ฟันน้ำนมลูกสุนัข (28 ซี่):** \`2 × (i 3/3, c 1/1, p 3/3)\` *(ไม่มี M และไม่มี P1)*\n• **Carnassial teeth (ฟันตัดฉีกเนื้อ):** **Upper P4** (3 ราก!) ขบกับ **Lower M1** (2 ราก)\n• **คลินิก:** ฝีรากฟัน Upper P4 มักบวมทะลุออกใต้หัวตา (Suborbital abscess)`;
  }

  if (q.includes('แมว') || q.includes('หมา') || q.includes('ต่าง') || q.includes('compare')) {
    return `🐶 vs 🐱 **จุดต่างสำคัญของกะโหลกสุนัขเทียบกับแมว (ออกสอบ Comparative Osteology):**\n\n1. **สูตรฟัน:** สุนัข 42 ซี่ \`2(I3/3 C1/1 P4/4 M2/3)\` vs แมว 30 ซี่ \`2(I3/3 C1/1 P3/2 M1/1)\`\n2. **เบ้าตา (Orbit):** ทั้งคู่เป็น *Incomplete bony orbit* แต่แมวเบ้าตากลมโตและแคบเข้าหากันมากกว่า\n3. **Tympanic bulla:** แมวมี Septum แบ่งภายในเป็น 2 ห้อง (Bilaminar) ชัดเจนกว่าสุนัข\n4. **Alar canal:** สุนัข **มี** Alar canal บน Basisphenoid แต่แมว **ไม่มี**!`;
  }

  if (bone) {
    const lms = bone.landmarks.map((l) => `• **${l.en}** (${l.th}): ${l.note}`).join('\n');
    return `📘 **สรุปจุดสำคัญของ ${name}**\n\n${bone.summaryTh}\n\n**ปุ่มกระดูกสำคัญ (Landmarks):**\n${lms}\n\n**ข้อต่อ (Articulations):** ${bone.articulations.join(', ')}`;
  }

  return `👋 ผมพร้อมช่วยติว **Canine Skull Osteology** ครับ! ลองคลิกเลือกกระดูกบนโมเดล 3D แล้วกดปุ่มคำถามด่วนด้านล่าง หรือพิมพ์ถามเรื่อง **สูตรฟัน, รูประสาท (Foramina), วิธีแยกซ้าย-ขวา, หรือเปรียบเทียบหมา vs แมว** ได้เลยครับ`;
}

export default function VetAiTutor({ selectedBoneId }) {
  const bone = selectedBoneId ? SKULL_BONES[selectedBoneId] : null;
  const [apiKey, setApiKey] = useState('');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'สวัสดีครับ! ผมคือ **AI Vet Osteology Tutor** 🩺\nคลิกเลือกกระดูกกะโหลกสุนัขใน 3D แล้วถามเรื่องปุ่มกระดูก, รูประสาท (Foramina), จุดฉีดยาชา, วิธีแยกซ้าย-ขวา หรือเทียบหมา-แมวได้เลย (ใช้งานได้ทันทีแบบออฟไลน์ หรือใส่ Gemini API Key เพื่อคุยอิสระได้ครับ)',
    },
  ]);

  const ask = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');

    // If user provided a Gemini API Key, call Gemini API live!
    if (apiKey.trim()) {
      setLoading(true);
      try {
        const ctx = bone
          ? `Currently selected canine skull bone: ${bone.en} (${bone.th}, NAV: ${bone.latin}). Summary: ${bone.summaryEn}`
          : 'Currently viewing full Canine Skull (Mesaticephalic dog).';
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
                      text: `You are an expert Veterinary Anatomy Professor teaching a Thai veterinary medicine student (อิงตำรา Miller's Anatomy of the Dog และศัพท์ NAV). Answer concisely in Thai mixed with accurate English/Latin anatomical terms.\n\nContext: ${ctx}\n\nStudent question: ${trimmed}`,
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
          generateOfflineVetAnswer(trimmed, bone);
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `⚠️ เชื่อมต่อ Gemini API ไม่สำเร็จ ใช้ฐานความรู้สัตวแพทย์ในเครื่องแทน:\n\n${generateOfflineVetAnswer(
              trimmed,
              bone
            )}`,
          },
        ]);
      } finally {
        setLoading(false);
      }
    } else {
      const reply = generateOfflineVetAnswer(trimmed, bone);
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    }
  };

  const quickPrompts = [
    bone ? `สรุปจุดออกสอบของ ${bone.en}` : 'สรุปสูตรฟันสุนัข + Carnassial teeth',
    bone ? `วิธีดูแยกซ้าย-ขวาของ ${bone.en}` : 'รูประสาทสำคัญ (Foramina) ที่ออกสอบบ่อย',
    bone ? `ความสำคัญทางคลินิกของ ${bone.en}` : 'เทียบกะโหลกหมา vs แมว',
    'เทียบกะโหลกหมา vs แมว',
  ];

  return (
    <div className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <Sparkles size={16} />
          <span>AI Vet Tutor</span>
          <span className="badge-soft">{apiKey ? 'Gemini Live' : 'Offline Vet DB'}</span>
        </div>
        <button
          className={`icon-btn-sm ${showKeyBox ? 'active' : ''}`}
          onClick={() => setShowKeyBox((v) => !v)}
          title="ใส่ Gemini API Key (ไม่บังคับ)"
        >
          <KeyRound size={14} />
        </button>
      </div>

      {showKeyBox && (
        <div className="api-key-box">
          <label>Gemini API Key (Optional — ขอฟรีจาก Google AI Studio)</label>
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
          กำลังโฟกัส: <strong>{bone.en}</strong> ({bone.th})
        </div>
      )}

      <div className="ai-messages">
        {messages.map((m, idx) => (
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
        {loading && <div className="ai-loading">กำลังวิเคราะห์ข้อมูลสัตวแพทย์...</div>}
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
          placeholder="ถามเรื่องกระดูก รูประสาท ยาชา สูตรฟัน..."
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
