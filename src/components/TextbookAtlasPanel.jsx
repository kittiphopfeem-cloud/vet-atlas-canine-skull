import React, { useState } from 'react';
import { BookMarked, Scissors, Sparkles, Crosshair } from 'lucide-react';
import { DENTAL_ROOT_TABLE, SKULL_FORAMINA } from '../data/canineSkullData';

export default function TextbookAtlasPanel({
  onSelectForamenById,
  onOpenSagittalView,
  selectedForamenId,
}) {
  const [plate, setPlate] = useState('ventral'); // 'ventral' | 'orbit' | 'cavity' | 'teeth'

  const jumpForamen = (id) => {
    const f = SKULL_FORAMINA.find((x) => x.id === id);
    if (f) onSelectForamenById(f);
  };

  // Interactive Ventral Skull Base Map (Miller's Fig. 5-5 & Popesko Fig. 176)
  const ventralNodes = [
    { id: 'f_interincisive', x: 150, y: 34, label: 'Interincisive canal', side: 'right' },
    { id: 'f_palatine_fissure', x: 132, y: 52, label: 'Palatine fissure', side: 'left' },
    { id: 'f_major_palatine', x: 120, y: 108, label: 'Major palatine f.', side: 'left', star: true },
    { id: 'f_minor_palatine', x: 115, y: 128, label: 'Minor palatine f.', side: 'left' },
    { id: 'f_optic_canal', x: 122, y: 168, label: '1. Optic canal (CN II)', side: 'left', star: true },
    { id: 'f_orbital_fissure', x: 118, y: 188, label: '2. Orbital fissure (III,IV,VI,V1)', side: 'left', star: true },
    { id: 'f_rostral_alar', x: 114, y: 208, label: '3. Rostral alar f. (V2)', side: 'left', star: true },
    { id: 'f_caudal_alar', x: 114, y: 228, label: 'Caudal alar f.', side: 'left', star: true },
    { id: 'f_oval', x: 112, y: 248, label: 'Oval f. (CN V3)', side: 'left', star: true },
    { id: 'f_musculotubal', x: 184, y: 244, label: 'Musculotubal canal', side: 'right', star: true },
    { id: 'f_foramen_lacerum', x: 174, y: 262, label: 'Foramen lacerum (ICA)', side: 'right', star: true },
    { id: 'f_petrotympanic', x: 200, y: 278, label: 'Petrotympanic fissure', side: 'right', star: true },
    { id: 'f_retroarticular', x: 100, y: 274, label: 'Retroarticular f.', side: 'left' },
    { id: 'f_stylomastoid', x: 204, y: 300, label: 'Stylomastoid f. (CN VII)', side: 'right', star: true },
    { id: 'f_jugular', x: 176, y: 318, label: 'Tympano-occipital / Jugular', side: 'right', star: true },
    { id: 'f_hypoglossal', x: 168, y: 336, label: 'Hypoglossal canal (CN XII)', side: 'right', star: true },
    { id: 'f_foramen_magnum', x: 150, y: 356, label: 'Foramen magnum', side: 'left', star: true },
  ];

  return (
    <div className="textbook-panel">
      <div className="tb-header">
        <div className="tb-title">
          <BookMarked size={16} />
          <span>Textbook Plates &amp; Cheat Sheets</span>
        </div>
        <div className="tb-sub">Miller’s Ch. 5 (pp.209–221) &amp; Popesko Figs. 172–176</div>
      </div>

      {/* 4 Plate Switcher */}
      <div className="tb-tabs">
        <button className={plate === 'ventral' ? 'active' : ''} onClick={() => setPlate('ventral')}>
          Fig. 5-5 ฐานกะโหลก
        </button>
        <button className={plate === 'orbit' ? 'active' : ''} onClick={() => setPlate('orbit')}>
          Fig. 5-4 รูในเบ้าตา
        </button>
        <button className={plate === 'cavity' ? 'active' : ''} onClick={() => setPlate('cavity')}>
          Fig. 5-14 โพรงสมอง
        </button>
        <button className={plate === 'teeth' ? 'active' : ''} onClick={() => setPlate('teeth')}>
          Fig. 5-11 ฟัน &amp; ราก
        </button>
      </div>

      {/* PLATE 1: INTERACTIVE VENTRAL SKULL MAP (FIG. 5-5) */}
      {plate === 'ventral' && (
        <div className="tb-body">
          <div className="tb-hint">
            <Crosshair size={13} /> คลิกที่จุดรูบนแผนภาพ 2D ด้านล่างเพื่อ <strong>ซูมกล้อง 3D ไปที่รูจริงทันที</strong> (⭐ = จุดเน้นออกสอบ)
          </div>

          <div className="schematic-card">
            <svg viewBox="0 0 300 385" className="schematic-svg">
              {/* Stylized Ventral Canine Skull Silhouette */}
              <path
                d="M150,18 C178,18 192,42 196,86 C202,126 216,144 238,176 C252,198 256,240 242,276 C228,312 206,336 184,352 C172,362 162,368 150,368 C138,368 128,362 116,352 C94,336 72,312 58,276 C44,240 48,198 62,176 C84,144 98,126 104,86 C108,42 122,18 150,18 Z"
                fill="rgba(232, 216, 188, 0.1)"
                stroke="rgba(232, 216, 188, 0.32)"
                strokeWidth="1.5"
              />
              {/* Zygomatic arches */}
              <path
                d="M84,158 C56,174 52,232 80,268 M216,158 C244,174 248,232 220,268"
                fill="none"
                stroke="rgba(232, 216, 188, 0.35)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Hard Palate & Choanae */}
              <path
                d="M118,46 L182,46 L190,148 Q150,136 110,148 Z"
                fill="rgba(168, 213, 208, 0.12)"
                stroke="rgba(168, 213, 208, 0.35)"
                strokeWidth="1"
              />
              <ellipse cx="150" cy="182" rx="18" ry="28" fill="rgba(5, 8, 14, 0.75)" stroke="rgba(255,255,255,0.18)" />
              {/* Tympanic Bullae */}
              <ellipse cx="112" cy="296" rx="16" ry="22" fill="rgba(229, 212, 136, 0.18)" stroke="rgba(229, 212, 136, 0.5)" />
              <ellipse cx="188" cy="296" rx="16" ry="22" fill="rgba(229, 212, 136, 0.18)" stroke="rgba(229, 212, 136, 0.5)" />
              {/* Foramen Magnum */}
              <circle cx="150" cy="356" r="11" fill="rgba(5, 8, 14, 0.85)" stroke="rgba(244, 114, 182, 0.7)" strokeWidth="1.5" />

              {/* Direction indicators */}
              <text x="150" y="12" textAnchor="middle" fill="#8b9bb4" fontSize="8.5" fontWeight="600">ROSTRAL (ปลายปาก)</text>
              <text x="150" y="381" textAnchor="middle" fill="#8b9bb4" fontSize="8.5" fontWeight="600">CAUDAL (ท้ายทอย)</text>

              {/* Clickable Foramen Nodes */}
              {ventralNodes.map((n) => {
                const isSel = selectedForamenId === n.id;
                const lx = n.side === 'left' ? 6 : 294;
                const tx = n.side === 'left' ? 8 : 292;
                return (
                  <g
                    key={n.id}
                    className={`sv-node ${isSel ? 'active' : ''}`}
                    onClick={() => jumpForamen(n.id)}
                  >
                    <line
                      x1={n.x}
                      y1={n.y}
                      x2={n.side === 'left' ? n.x - 16 : n.x + 16}
                      y2={n.y}
                      stroke={isSel ? '#ffffff' : n.star ? '#38bdf8' : 'rgba(255,255,255,0.35)'}
                      strokeWidth={isSel ? 1.6 : 0.9}
                    />
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={isSel ? 4.5 : n.star ? 3.5 : 2.8}
                      fill={isSel ? '#38bdf8' : n.star ? '#fbbf24' : '#94a3b8'}
                      stroke="#05070b"
                      strokeWidth="1"
                    />
                    <text
                      x={tx}
                      y={n.y + 3}
                      textAnchor={n.side === 'left' ? 'start' : 'end'}
                      fill={isSel ? '#ffffff' : n.star ? '#e0f2fe' : '#94a3b8'}
                      fontSize="8.2"
                      fontWeight={isSel || n.star ? '600' : '400'}
                    >
                      {n.star ? '★ ' : ''}{n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">👂 หูชั้นกลาง &amp; หูชั้นใน (Miller’s Fig. 5-8, p.212)</div>
            <p className="read-p-th">
              • <strong>Tympanic part:</strong> Tympanic bulla + External acoustic meatus + กระดูกหู 3 ชิ้น (<strong>Malleus</strong> ติดแก้วหู → <strong>Incus</strong> → <strong>Stapes</strong> ติด Vestibular window){'\n'}
              • <strong>Petrous part:</strong> เมื่อเปิด Bulla จะเห็น <strong>Promontory</strong> ที่มี <strong>Cochlear window</strong> และมี <strong>Vestibular window</strong> อยู่ด้านบน; <strong>Mastoid process</strong> เป็นส่วนเดียวของ Petrous ที่โผล่ด้านนอก!
            </p>
          </div>
        </div>
      )}

      {/* PLATE 2: ORBITAL & PTERYGOPALATINE FORAMINA SEQUENCE (FIG. 5-4) */}
      {plate === 'orbit' && (
        <div className="tb-body">
          <div className="callout-box amber">
            <div className="cb-head">
              <Sparkles size={14} /> ลำดับ 3 รูท้ายเบ้าตา (Rostral → Caudal · ออกสอบทุกปี!)
            </div>
            <div className="seq-list">
              {[
                { id: 'f_optic_canal', num: '1', name: 'Optic canal (Presphenoid)', pass: 'CN II (Optic n.)' },
                { id: 'f_orbital_fissure', num: '2', name: 'Orbital fissure (Pre/Basisphenoid)', pass: 'CN III, IV, VI, V1 (Ophthalmic)' },
                { id: 'f_rostral_alar', num: '3', name: 'Rostral alar foramen (Basisphenoid)', pass: 'Maxillary a. + CN V2 (จาก Round f.)' },
              ].map((s) => (
                <button key={s.id} className="seq-btn" onClick={() => jumpForamen(s.id)}>
                  <span className="lm-num">{s.num}</span>
                  <div>
                    <div className="lm-en">{s.name}</div>
                    <div className="lm-th">→ {s.pass}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="read-block">
            <h4 className="read-label">กลุ่มรูใน Pterygopalatine Fossa (ด้านหน้าเบ้าตา · Fig. 5-4)</h4>
            <div className="clean-card-list">
              {[
                { id: 'f_lacrimal', title: 'Fossa for lacrimal sac → Nasolacrimal canal', note: 'อยู่บนสุด (เหนือ Maxillary foramen) บนกระดูก Lacrimal' },
                { id: 'f_maxillary', title: 'Maxillary foramen (Rostrolateral)', note: 'ทางเข้าด้านท้ายของ Infraorbital canal (CN V2, a., v.) → ออกที่ Infraorbital foramen เหนือ P3' },
                { id: 'f_sphenopalatine', title: 'Sphenopalatine foramen (อยู่ด้าน Dorsal)', note: 'Sphenopalatine a./v. + Caudal nasal n. เข้าสู่โพรงจมูก' },
                { id: 'f_caudal_palatine', title: 'Caudal palatine foramen (อยู่ด้าน Ventral)', note: 'Major palatine a./v./n. เข้า Palatine canal → โผล่ที่ Major palatine f. บนเพดานแข็ง' },
              ].map((item) => (
                <button key={item.id} className="foramen-read-card" onClick={() => jumpForamen(item.id)}>
                  <div className="frc-en">{item.title}</div>
                  <div className="frc-clin">{item.note}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PLATE 3: CRANIAL CAVITY 3 FOSSAE & INTERNAL FORAMINA (FIGS. 5-14 & 5-15) */}
      {plate === 'cavity' && (
        <div className="tb-body">
          <button className="primary-btn" onClick={onOpenSagittalView}>
            <Scissors size={14} /> เปิดโหมดผ่ากลาง CT (Sagittal Cut) ดูโพรงสมองใน 3D
          </button>

          <div className="clean-card-list">
            <div className="landmark-item">
              <div className="lm-en">1. Rostral Cranial Fossa (หน้าต่อ Optic canal)</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                พื้น = Presphenoid + <strong>Cribriform plate</strong> (CN I) · รองรับ Olfactory bulbs &amp; Rostral frontal lobes
              </p>
            </div>
            <div className="landmark-item">
              <div className="lm-en">2. Middle Cranial Fossa (Optic canal → Petrosal crest &amp; Dorsum sellae)</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                กว้างที่สุด! มี <strong>Sella turcica (Hypophyseal fossa)</strong> รองรับต่อมใต้สมอง และรู Optic canal → Orbital fissure → <strong>Round foramen (CN V2)</strong> → <strong>Oval foramen (CN V3 + Middle meningeal a.)</strong>
              </p>
            </div>
            <div className="landmark-item">
              <div className="lm-en">3. Caudal Cranial Fossa (Petrosal crest → Foramen magnum)</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                พื้น = Basioccipital + Petrous temporal · รองรับ Cerebellum, Pons, Medulla · มี <strong>Tentorium osseum</strong> กั้นด้านบน
              </p>
            </div>
          </div>

          <div className="read-block">
            <h4 className="read-label">รูเปิดด้านในโพรงสมอง (คลิกเพื่อส่องใน Sagittal 3D)</h4>
            <div className="clean-card-list">
              {[
                { id: 'f_trigeminal_canal', title: 'Canal for trigeminal nerve', note: 'ปลายหน้า Petrous temporal — ที่อยู่ของ Trigeminal ganglion' },
                { id: 'f_internal_acoustic', title: 'Internal acoustic meatus', note: 'ทางผ่านของ CN VII (Facial) & CN VIII (Vestibulocochlear)' },
                { id: 'f_jugular', title: 'Jugular foramen', note: 'CN IX, X, XI + Sigmoid venous sinus (ออกภายนอกทาง Tympano-occipital fissure)' },
                { id: 'f_hypoglossal', title: 'Hypoglossal canal', note: 'CN XII (Hypoglossal nerve)' },
                { id: 'f_condyloid_canal', title: 'Condyloid canal', note: 'อยู่ด้าน Dorsal ต่อ Hypoglossal canal — ทางผ่าน Venous sinus' },
              ].map((item) => (
                <button
                  key={item.id}
                  className="foramen-read-card"
                  onClick={() => {
                    onOpenSagittalView();
                    jumpForamen(item.id);
                  }}
                >
                  <div className="frc-en">{item.title}</div>
                  <div className="frc-clin">{item.note}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">🩸 เส้นทางหลอดเลือดดำโพรงสมอง (Venous Sinus · p.221)</div>
            <p className="read-p-th">
              Dorsal sagittal sinus → <strong>Transverse canal</strong> → <strong>Transverse groove</strong> → <strong>Temporal sinus</strong> → ออกทาง <strong>Retroarticular foramen</strong> (Emissary v.) → Maxillary vein
            </p>
          </div>
        </div>
      )}

      {/* PLATE 4: TOOTH ROOTS & DENTAL FORMULA CHEAT SHEET (FIG. 5-11) */}
      {plate === 'teeth' && (
        <div className="tb-body">
          <div className="callout-box amber">
            <div className="cb-head">🦷 สูตรฟันสุนัข (Miller’s p.219)</div>
            <p className="read-p-th">
              • <strong>ฟันถาวร (42 ซี่):</strong> <code>2 × (I 3/3, C 1/1, P 4/4, M 2/3)</code> ขึ้นครบ 6–7 เดือน{'\n'}
              • <strong>ฟันน้ำนม (28 ซี่):</strong> <code>2 × (i 3/3, c 1/1, p 3/3)</code> ขึ้น 4–8 สัปดาห์{'\n'}
              • <strong>ไม่มีฟันน้ำนมนำมาก่อน:</strong> P1 และฟันกราม M ทุกซี่!
            </p>
          </div>

          <div className="dental-table-wrap">
            <table className="dental-table">
              <thead>
                <tr>
                  <th>ซี่ฟัน</th>
                  <th>บน (Upper)</th>
                  <th>ล่าง (Lower)</th>
                </tr>
              </thead>
              <tbody>
                {DENTAL_ROOT_TABLE.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="dt-name">{row.tooth}</div>
                      <div className="dt-note">{row.note}</div>
                    </td>
                    <td className={row.upper.includes('3') ? 'dt-hi' : ''}>{row.upper}</td>
                    <td className={row.lower.includes('⭐') ? 'dt-hi' : ''}>{row.lower}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">📐 ชื่อพื้นผิวของฟัน (Tooth Surfaces · p.219)</div>
            <p className="read-p-th">
              • <strong>Vestibular:</strong> ด้านนอกติดแก้ม/ริมฝีปาก{'\n'}
              • <strong>Lingual / Palatine:</strong> ด้านในติดลิ้น (ล่าง) / ติดเพดานปาก (บน){'\n'}
              • <strong>Mesial / Distal:</strong> ด้านชิดแนวกลางเข้าหา I1 / ด้านไกลออกไป{'\n'}
              • <strong>Occlusal (Masticating):</strong> ด้านบดเคี้ยวที่สบกับฟันตรงข้าม
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
