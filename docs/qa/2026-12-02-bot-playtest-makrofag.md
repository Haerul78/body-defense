# QA — Bot playtest dengan Makrofag (2026-12-02)

Perintah: `BOT_CHAR=macrophage npm run playtest:bot` (tanpa Memori, 3 stage × 3 seed sama dengan
[laporan power-up](2026-12-02-bot-playtest-powerups-memori.md), 1 worker, ±10 menit). Data mentah:
`docs/qa/data/bot-playtest-2026-12-02-macrophage.jsonl`. Pembanding: Neutrofil tanpa Memori pada kampanye itu.

## Hasil
| Stage | Skor Makrofag (per run) | Rata-rata | vs Neutrofil | Durasi | Damage |
|---|---|---|---|---|---|
| 1-1 | 17.850 · 17.500 · 18.200 | 17.850 | +1,8% (17.533) | 47–50 s | 0 |
| 1-2 | 33.100 · 30.750 · 33.500 | 32.450 | −2,2% (33.167) | 54–60 s | 1 hati dari 3 run |
| 1-3 | 49.850 · 48.450 · 49.050 | 49.117 | +2,4% (47.983) | 111–132 s | 1 hati dari 3 run |

- Semua 9 run menang dengan rank S; FPS min 57. Boss 1-3: 28, 26, 40 detik (Neutrofil: 24, 27, 37 s).
- **Skor tidak berbeda** (−2,2% sampai +2,4%, di dalam variasi antar-seed ±3,5%), sama seperti temuan power-up dan
  Memori: skor ditentukan jumlah musuh dan combo, bukan kecepatan membunuh.
- **Stage 1-3 jauh lebih lama** (111–132 s vs 91–102 s untuk Neutrofil): jarak tembak pendek (93 px) dan laju
  tembak 20% lebih lambat membuat bot harus mendekat ke musuh dan boss, jadi wave dan boss selesai lebih lambat.
  Bot yang hanya melaju ke musuh terdekat tidak memanfaatkan 4 hati dan semburan jarak dekat secara optimal.
- Ambang rank **tidak diubah**: rank dikalibrasi dengan Neutrofil (sel dasar), dan skor Makrofag setara.

## Batasan
- Bot tidak menunjukkan apakah Makrofag **terasa** lebih mudah atau sulit bagi manusia: 4 hati dan semburan 3 arah
  baru berarti bila pemain sering terkena damage, sedangkan bot hampir tidak pernah.
- Angka Makrofag (`characters.json`: +1 hati, gerak ×0,9, jeda tembak ×1,2, 3 granula 22°, jarak ×0,55) adalah
  tebakan beralasan, belum dimainkan manusia.
- 9 run, satu mesin.
