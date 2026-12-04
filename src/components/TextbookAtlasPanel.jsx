import React, { useState } from 'react';
import { BookMarked, Scissors, Sparkles, Crosshair } from 'lucide-react';
import { DENTAL_ROOT_TABLE, SKULL_FORAMINA } from '../data/canineSkullData';

export default function TextbookAtlasPanel({
  lang,
  onSelectForamenById,
  onOpenSagittalView,
  selectedForamenId,
}) {
  const [plate, setPlate] = useState('ventral');
  const isEn = lang === 'en';

  const jumpForamen = (id) => {
    const f = SKULL_FORAMINA.find((x) => x.id === id);
    if (f) onSelectForamenById(f);
  };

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
          <span>{isEn ? 'Anatomical Reference Plates' : 'แผนภาพอ้างอิงทางกายวิภาคศาสตร์'}</span>
        </div>
        <div className="tb-sub">Miller’s Guide to the Dissection of the Dog (Ch. 5) &amp; Popesko Figs. 172–176</div>
      </div>

      <div className="tb-tabs">
        <button className={plate === 'ventral' ? 'active' : ''} onClick={() => setPlate('ventral')}>
          {isEn ? 'Fig. 5-5 Ventral Base' : 'Fig. 5-5 ฐานกะโหลก'}
        </button>
        <button className={plate === 'orbit' ? 'active' : ''} onClick={() => setPlate('orbit')}>
          {isEn ? 'Fig. 5-4 Orbital Group' : 'Fig. 5-4 เบ้าตา'}
        </button>
        <button className={plate === 'cavity' ? 'active' : ''} onClick={() => setPlate('cavity')}>
          {isEn ? 'Fig. 5-14 Cranial Fossae' : 'Fig. 5-14 โพรงสมอง'}
        </button>
        <button className={plate === 'teeth' ? 'active' : ''} onClick={() => setPlate('teeth')}>
          {isEn ? 'Fig. 5-11 Dentition' : 'Fig. 5-11 ฟันและรากฟัน'}
        </button>
      </div>

      {plate === 'ventral' && (
        <div className="tb-body">
          <div className="tb-hint">
            <Crosshair size={13} />
            <span>
              {isEn
                ? 'Select any foramen on the 2D ventral diagram to focus the 3D cranium directly onto that anatomical opening.'
                : 'คลิกที่ตำแหน่งรูเปิดบนแผนภาพ 2 มิติ เพื่อปรับมุมกล้อง 3 มิติไปยังตำแหน่งจริงบนกะโหลกศีรษะโดยอัตโนมัติ'}
            </span>
          </div>

          <div className="schematic-card">
            <svg viewBox="0 0 300 385" className="schematic-svg">
              <path
                d="M150,18 C178,18 192,42 196,86 C202,126 216,144 238,176 C252,198 256,240 242,276 C228,312 206,336 184,352 C172,362 162,368 150,368 C138,368 128,362 116,352 C94,336 72,312 58,276 C44,240 48,198 62,176 C84,144 98,126 104,86 C108,42 122,18 150,18 Z"
                fill="rgba(232, 216, 188, 0.09)"
                stroke="rgba(232, 216, 188, 0.34)"
                strokeWidth="1.5"
              />
              <path
                d="M84,158 C56,174 52,232 80,268 M216,158 C244,174 248,232 220,268"
                fill="none"
                stroke="rgba(232, 216, 188, 0.35)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M118,46 L182,46 L190,148 Q150,136 110,148 Z"
                fill="rgba(168, 213, 208, 0.12)"
                stroke="rgba(168, 213, 208, 0.35)"
                strokeWidth="1"
              />
              <ellipse cx="150" cy="182" rx="18" ry="28" fill="rgba(5, 8, 14, 0.78)" stroke="rgba(255,255,255,0.18)" />
              <ellipse cx="112" cy="296" rx="16" ry="22" fill="rgba(229, 212, 136, 0.18)" stroke="rgba(229, 212, 136, 0.5)" />
              <ellipse cx="188" cy="296" rx="16" ry="22" fill="rgba(229, 212, 136, 0.18)" stroke="rgba(229, 212, 136, 0.5)" />
              <circle cx="150" cy="356" r="11" fill="rgba(5, 8, 14, 0.85)" stroke="rgba(244, 114, 182, 0.7)" strokeWidth="1.5" />

              <text x="150" y="12" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="600">
                {isEn ? 'ROSTRAL' : 'ROSTRAL (ด้านหน้า)'}
              </text>
              <text x="150" y="381" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="600">
                {isEn ? 'CAUDAL' : 'CAUDAL (ด้านท้าย)'}
              </text>

              {ventralNodes.map((n) => {
                const isSel = selectedForamenId === n.id;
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
                      fill={isSel ? '#38bdf8' : n.star ? '#d4af7a' : '#94a3b8'}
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
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">
              {isEn ? 'Middle & Inner Ear Osteology (Miller’s Fig. 5-8)' : 'โครงสร้างกระดูกหูชั้นกลางและหูชั้นใน (Miller’s Fig. 5-8)'}
            </div>
            <p className="read-p-th">
              {isEn
                ? '• Tympanic part: Encloses the middle ear cavity and auditory ossicles (Malleus → Incus → Stapes in the vestibular window).\n• Petrous part: Contains the bony labyrinth, promontory (cochlear window), and vestibular window; the mastoid process is the sole external projection of the petrous part.'
                : '• ส่วน Tympanic part: ห่อหุ้มโพรงหูชั้นกลางและกระดูกหู 3 ชิ้น ได้แก่ Malleus (ยึดติดเยื่อแก้วหู), Incus และ Stapes (สวมบน Vestibular window)\n• ส่วน Petrous part: บรรจุโครงสร้างหูชั้นใน มีส่วนนูน Promontory (ซึ่งมี Cochlear window) และ Vestibular window อยู่ด้านบน โดยมี Mastoid process เป็นส่วนเดียวที่ยื่นออกสู่ภายนอก'}
            </p>
          </div>
        </div>
      )}

      {plate === 'orbit' && (
        <div className="tb-body">
          <div className="callout-box amber">
            <div className="cb-head">
              <Sparkles size={14} />{' '}
              {isEn
                ? 'Caudal Orbital Openings (Rostral to Caudal)'
                : 'ลำดับช่องเปิดท้ายเบ้าตา (เรียงจากด้าน Rostral ไป Caudal)'}
            </div>
            <div className="seq-list">
              {[
                { id: 'f_optic_canal', num: '1', name: 'Optic canal (Presphenoid)', pass: 'Optic nerve (CN II) & internal ophthalmic artery' },
                { id: 'f_orbital_fissure', num: '2', name: 'Orbital fissure (Presphenoid / Basisphenoid)', pass: 'CN III, CN IV, CN VI, and Ophthalmic nerve (CN V1)' },
                { id: 'f_rostral_alar', num: '3', name: 'Rostral alar foramen (Basisphenoid)', pass: 'Maxillary artery & Maxillary nerve (CN V2 via round foramen)' },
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
            <h4 className="read-label">
              {isEn ? 'Pterygopalatine Fossa Foramina (Fig. 5-4)' : 'กลุ่มรูเปิดในแอ่ง Pterygopalatine Fossa (Fig. 5-4)'}
            </h4>
            <div className="clean-card-list">
              {[
                {
                  id: 'f_lacrimal',
                  title: 'Fossa for lacrimal sac → Nasolacrimal canal',
                  note: isEn
                    ? 'Located on the lacrimal bone dorsal to the maxillary foramen; transmits the nasolacrimal duct.'
                    : 'ตั้งอยู่บนกระดูก Lacrimal เหนือต่อ Maxillary foramen เป็นทางผ่านของท่อน้ำตา (Nasolacrimal duct)',
                },
                {
                  id: 'f_maxillary',
                  title: 'Maxillary foramen (Rostrolateral)',
                  note: isEn
                    ? 'Caudal entrance to the infraorbital canal transmitting the infraorbital nerve (CN V2), artery, and vein.'
                    : 'ช่องทางเข้าด้านท้ายของ Infraorbital canal เป็นทางผ่านของเส้นประสาทและหลอดเลือด Infraorbital (CN V2)',
                },
                {
                  id: 'f_sphenopalatine',
                  title: 'Sphenopalatine foramen (Dorsal)',
                  note: isEn
                    ? 'Positioned dorsal to the caudal palatine foramen; transmits the caudal nasal nerve and sphenopalatine vessels.'
                    : 'ตั้งอยู่ด้านบน (Dorsal) ต่อ Caudal palatine foramen เป็นทางผ่านของ Caudal nasal nerve และหลอดเลือด Sphenopalatine',
                },
                {
                  id: 'f_caudal_palatine',
                  title: 'Caudal palatine foramen (Ventral)',
                  note: isEn
                    ? 'Positioned ventral to the sphenopalatine foramen; conducts the major palatine nerve and vessels to the hard palate.'
                    : 'ตั้งอยู่ด้านล่าง (Ventral) ต่อ Sphenopalatine foramen นำเส้นประสาทและหลอดเลือด Major palatine สู่เพดานแข็ง',
                },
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

      {plate === 'cavity' && (
        <div className="tb-body">
          <button className="primary-btn" onClick={onOpenSagittalView}>
            <Scissors size={14} />{' '}
            {isEn ? 'Enable Median Sagittal Section in 3D' : 'เปิดภาพตัดแบ่งแนวกลางลำตัว (Sagittal Section)'}
          </button>

          <div className="clean-card-list">
            <div className="landmark-item">
              <div className="lm-en">1. Rostral Cranial Fossa</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                {isEn
                  ? 'Rostral to the optic canals. Floor formed by presphenoid and cribriform plate (CN I); houses the olfactory bulbs and rostral frontal lobes.'
                  : 'อยู่ด้านหน้าต่อ Optic canals พื้นประกอบด้วยกระดูก Presphenoid และแผ่น Cribriform plate (CN I) รองรับ Olfactory bulbs และสมองกลีบหน้า'}
              </p>
            </div>
            <div className="landmark-item">
              <div className="lm-en">2. Middle Cranial Fossa</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                {isEn
                  ? 'Extends from optic canals to petrosal crests and dorsum sellae. Contains the sella turcica (hypophyseal fossa), orbital fissure, round foramen (CN V2), and oval foramen (CN V3).'
                  : 'ครอบคลุมจาก Optic canals ถึง Petrosal crests และ Dorsum sellae ประกอบด้วย Sella turcica (แอ่งต่อมใต้สมอง), Orbital fissure, Round foramen (CN V2) และ Oval foramen (CN V3)'}
              </p>
            </div>
            <div className="landmark-item">
              <div className="lm-en">3. Caudal Cranial Fossa</div>
              <p className="lm-desc" style={{ paddingLeft: 0 }}>
                {isEn
                  ? 'Extends from petrosal crests to foramen magnum. Houses the cerebellum, pons, and medulla oblongata beneath the tentorium osseum.'
                  : 'ครอบคลุมจาก Petrosal crests ถึง Foramen magnum รองรับสมองน้อย (Cerebellum), Pons และ Medulla oblongata โดยมี Tentorium osseum กั้นด้านบน'}
              </p>
            </div>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">
              {isEn ? 'Cranial Venous Sinus Pathway (p. 221)' : 'เส้นทางระบายเลือดดำภายในโพรงสมอง (p. 221)'}
            </div>
            <p className="read-p-th">
              Dorsal sagittal sinus → <strong>Transverse canal</strong> → <strong>Transverse groove</strong> → <strong>Temporal sinus</strong> → <strong>Retroarticular foramen</strong> (Emissary vein) → Maxillary vein
            </p>
          </div>
        </div>
      )}

      {plate === 'teeth' && (
        <div className="tb-body">
          <div className="callout-box amber">
            <div className="cb-head">
              {isEn ? 'Canine Dental Formulas (Miller’s p. 219)' : 'สูตรฟันสุนัขตามตำรากายวิภาคศาสตร์ (Miller’s p. 219)'}
            </div>
            <p className="read-p-th">
              {isEn
                ? '• Permanent (42 teeth): 2 × (I 3/3, C 1/1, P 4/4, M 2/3) — complete by 6–7 months.\n• Deciduous (28 teeth): 2 × (i 3/3, c 1/1, p 3/3) — erupts at 4–8 weeks.\n• Note: P1 and all molar teeth have no deciduous predecessors.'
                : '• ฟันถาวร (42 ซี่): 2 × (I 3/3, C 1/1, P 4/4, M 2/3) — ขึ้นครบเมื่ออายุ 6–7 เดือน\n• ฟันน้ำนม (28 ซี่): 2 × (i 3/3, c 1/1, p 3/3) — ขึ้นช่วงอายุ 4–8 สัปดาห์\n• หมายเหตุ: ฟันกรามน้อยซี่ที่ 1 (P1) และฟันกราม (Molars) ทุกซี่ไม่มีฟันน้ำนมนำมาก่อน'}
            </p>
          </div>

          <div className="dental-table-wrap">
            <table className="dental-table">
              <thead>
                <tr>
                  <th>{isEn ? 'Tooth Group' : 'กลุ่มฟัน'}</th>
                  <th>{isEn ? 'Maxillary' : 'ขากรรไกรบน'}</th>
                  <th>{isEn ? 'Mandibular' : 'ขากรรไกรล่าง'}</th>
                </tr>
              </thead>
              <tbody>
                {DENTAL_ROOT_TABLE.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="dt-name">{row.tooth}</div>
                      <div className="dt-note">{row.note}</div>
                    </td>
                    <td className={row.upper.includes('3') ? 'dt-hi' : ''}>
                      {isEn ? row.upper.replace('ราก', 'roots').replace('ไม่มี (—)', 'None') : row.upper}
                    </td>
                    <td className={row.lower.includes('⭐') ? 'dt-hi' : ''}>
                      {isEn ? row.lower.replace('ราก', 'roots') : row.lower}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="callout-box emerald">
            <div className="cb-head">
              {isEn ? 'Dental Surface Nomenclature (p. 219)' : 'คำศัพท์เรียกพื้นผิวของฟัน (Dental Surfaces)'}
            </div>
            <p className="read-p-th">
              {isEn
                ? '• Vestibular: Outer surface facing lips/cheeks.\n• Lingual / Palatine: Inner surface facing tongue (lower) or palate (upper).\n• Mesial / Distal: Contact surfaces toward or away from the first incisor (I1).\n• Occlusal: Masticating surface facing the opposing dental arch.'
                : '• Vestibular surface: พื้นผิวด้านนอกชิดแก้มและริมฝีปาก\n• Lingual / Palatine surface: พื้นผิวด้านในชิดลิ้น (ฟันล่าง) หรือชิดเพดานปาก (ฟันบน)\n• Mesial / Distal surface: ด้านประชิดที่หันเข้าหาหรือหันออกจากฟันตัดซี่ที่ 1 (I1)\n• Occlusal surface: พื้นผิวด้านบดเคี้ยวที่สบกับฟันคู่ตรงข้าม'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
