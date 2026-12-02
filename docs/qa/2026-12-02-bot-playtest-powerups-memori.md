# QA — Bot playtest dengan power-up dan Memori Imun (2026-12-02)

Perintah: `npm run playtest:bot` (tanpa Memori) dan `BOT_META=max npm run playtest:bot` (semua peningkatan Memori
Imun di tingkat maksimal). 3 stage × 3 seed (seed sama dengan [laporan upgrade](2026-12-02-bot-playtest-upgrades.md)),
Chromium headless, 1 worker, ±10,5 menit per kampanye. Data mentah: `docs/qa/data/bot-playtest-2026-12-02-*.jsonl`.

Perubahan bot: kini **selalu memungut power-up sementara** yang lewat dan mencatat berapa kali tiap power-up
diaktifkan; `BOT_META=max` memberi save dengan semua peningkatan Memori maksimal. Selebihnya sama (tetap lebih
unggul dari manusia: bidikan sempurna, tahu posisi semua peluru, hampir tidak pernah terkena damage).

## Hasil — rata-rata skor

| Stage | Laporan upgrade (dasar kalibrasi lama) | + power-up, tanpa Memori | + power-up, Memori maks |
|---|---|---|---|
| 1-1 | 16.917 | 17.533 (+3,6%) | 18.000 (+6,4%) |
| 1-2 | 32.233 | 33.167 (+2,9%) | 32.450 (+0,7%) |
| 1-3 | 48.800 | 47.983 (−1,7%) | 50.050 (+2,6%) |

Skor per run (tanpa Memori / Memori maks):
- 1-1: 18.050 · 17.700 · 16.850 / 17.600 · 17.700 · 18.700
- 1-2: 33.000 · 33.100 · 33.400 / 32.950 · 33.350 · 31.050
- 1-3: 45.100 · 49.600 · 49.250 / 49.950 · 52.400 · 47.800

| | Tanpa Memori | Memori maks |
|---|---|---|
| Durasi 1-1 / 1-2 / 1-3 | 47–53 / 55–60 / 91–102 s | 44–47 / 56–60 / 87–103 s |
| Boss (1-3) | 24, 27, 37 s | 24, 25, 34 s |
| Damage diterima | 1 hati dari 9 run | 0 |
| FPS min | 58 | 58 |
| Power-up diaktifkan per run (1-1 / 1-2 / 1-3) | 2,3 / 3,0 / 4,7 | 3,0 / 2,3 / 4,0 |

Semua 18 run menang dengan rank S (ambang lama maupun baru).

## Temuan
1. **Power-up dan Memori hampir tidak menggeser skor bot** (−1,7% sampai +6,4%, selisih antar-seed dalam satu
   kondisi sendiri ±3,5%). Skor dibatasi jumlah musuh per wave dan pengali combo, bukan seberapa cepat musuh mati;
   power-up hanya mempercepat selesai (beberapa detik lebih singkat di 1-1 dan boss).
2. Bot memungut ±2–5 power-up per run, artinya di stage 1-1 salah satu power-up aktif hingga sekitar sepertiga waktu.
   Frekuensi drop tampak memadai dari sisi bot, tetapi **efeknya pada kesulitan tidak terukur** oleh bot karena bot nyaris tidak
   pernah terkena damage — sinyal ini hanya bisa dari pemain manusia.
3. Memori maksimal membuat bot sedikit lebih cepat, tidak lebih tinggi skornya. Pemain veteran bukan "dewa".

## Kalibrasi rank (diterapkan)
Aturan lama dipertahankan: S = 85%, A = 60%, B = 35% rata-rata skor bot, dibulatkan ke ratusan. Rata-ratanya kini
dari **27 run** (laporan upgrade + dua kampanye baru), karena ketiganya mengukur permainan yang sah dan
selisihnya kecil: 1-1 17.483 · 1-2 32.617 · 1-3 48.944.

| Stage | S (lama → baru) | A | B |
|---|---|---|---|
| 1-1 | 14.400 → **14.900** | 10.200 → **10.500** | 5.900 → **6.100** |
| 1-2 | 27.400 → **27.700** | 19.300 → **19.600** | 11.300 → **11.400** |
| 1-3 | 41.500 → **41.600** | 29.300 → **29.400** | 17.100 (tetap) |

Perubahan ≤ 3,5%: rank pada dasarnya tidak berubah. Ambang tidak dinaikkan lebih jauh karena selisihnya masih
di dalam variasi antar-seed.

**Penjaga baru:** `tests/unit/rankCalibration.test.ts` membaca data bot di `docs/qa/data` dan memastikan, per stage:
semua run bot yang menang mendapat S, S berada di antara 75% dan 100% rata-rata bot, A ≈ 60–80% dan B ≈ 30–45% dari S.
Dibuktikan dengan mutasi: S dinaikkan di atas skor bot → gagal; S diturunkan di bawah A → data ditolak.

## Batasan (jujur)
- Bot bukan manusia. Ambang di atas berarti "bot sempurna hampir selalu S"; **persentase pemain manusia yang
  mendapat S/A/B belum diketahui** dan hanya playtest manusia yang bisa menjawabnya.
- Hanya 9 run per kondisi dan satu mesin; variasi antar-seed ±3,5% setara selisih yang diamati.
- Bot tidak menguji keseimbangan power-up (mis. apakah Demam terlalu kuat terhadap boss), hanya skor dan waktu.
- Kalibrasi dijalankan dengan komputer yang tidak sibuk (FPS min 58).
