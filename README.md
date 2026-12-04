# VetAtlas 3D — Canine Skull Osteology (กะโหลกสุนัข 3 มิติ)

Interactive 3D Veterinary Anatomy web application for studying **Canine Skull Osteology** (*Canis lupus familiaris*), aligned with *Miller's Guide to the Dissection of the Dog (Ch. 5)*, *Popesko's Atlas (Figs. 172–176)*, and *Nomina Anatomica Veterinaria (NAV)*.

## Features
- **Cornell University Micro-CT 22-Piece Segmented Dog Skull (`cornell_dog_skull.glb`)** — Individual real micro-CT cranial bones with Taubin smoothing & baked Cavity AO. Supports 1-click **Hide Zygomatic Arch (Fig. 5-2)**, **Isolate Bone**, **Exploded View (22 pieces)**, and **Sagittal Cutaway**.
- **NIH 3D HRCT Skull + Articulated Mandible** — Switchable mode with TMJ jaw open/close articulation (`0°–42°`).
- **32 Canine Skull Foramina** — Interactive 3D glowing pins, camera auto-zoom, neurovascular passages, and `★` exam highlights.
- **2D Textbook Plates ↔ 3D Sync** — Interactive *Fig. 5-5* ventral skull map, *Fig. 5-4* orbital foramina sequence, *Fig. 5-14* cranial fossae, and *Fig. 5-11* tooth root table.
- **Bilingual (EN + TH + Latin NAV)**, **3D Bell-Ringer Quiz**, **AI Vet Tutor**, and custom `.GLB/.STL` importer.

## Run Locally
```bash
npm install
npm run dev
```

## 3D Specimen Credits & Open-Access Attributions
- **Cornell University Veterinary Teaching Collection (`CUHL 9`)**: Hooker, W. C., Liu, R. R., Slack, A. M., Schachner, E. R., Ryerson, W. G., & Hedrick, B. P. (2025). *3D Printing an Explodable Dog Skull for Veterinary Education*. MorphoMuseuM, 11, e276. DOI: `10.18563/journal.m3.276` (`M3#1858`, `M3#1859`).
- **NIH 3D (`3DPX-022753`)**: HRCT Canine Cranium & Mandible (Public Domain / Open Access).
