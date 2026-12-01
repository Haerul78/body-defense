# QA — Bot playtest World 1 (2026-12-01)

Perintah: `npm run playtest:bot` (`tests/playtest/bot.playtest.ts`). 3 stage × 3 seed, Chromium headless, data `src/data/*.json` versi Phase B (commit `cd4753e`).

## Tentang bot
Bot memakai input virtual `InputManager` (jalur yang sama dengan pemain; hanya sumber input berbeda), bereaksi 30×/detik:
bidik musuh terdekat + tembak terus, menjauhi musuh (<110 px) dan peluru (<60 px), menjauhi dinding, mengambil item
bila perlu, dash saat musuh <24 px / peluru <22 px. **Bot lebih unggul dari manusia** (tidak pernah lengah, bidikan sempurna,
tahu posisi semua peluru) → hasil ini adalah **batas atas** kemampuan, bukan gambaran pemain baru.

## Hasil
| Stage | Seed | Menang | Skor | Rank | Combo terbaik | Durasi | Damage diterima | FPS min |
|---|---|---|---|---|---|---|---|---|
| 1-1 | 1101 | ✅ | 12.000 | S | 19 | 36 s | 0 | 58 |
| 1-1 | 2101 | ✅ | 11.650 | S | 19 | 34 s | 0 | 59 |
| 1-1 | 3101 | ✅ | 10.950 | S | 18 | 38 s | 0 | 59 |
| 1-2 | 1102 | ✅ | 22.800 | S | 29 | 45 s | 0 | 59 |
| 1-2 | 2102 | ✅ | 21.200 | S | 28 | 46 s | 0 | 59 |
| 1-2 | 3102 | ✅ | 21.600 | S | 28 | 44 s | 0 | 59 |
| 1-3 | 1103 | ✅ | 32.150 | S | 38 | 53 s | 0 | 59 |
| 1-3 | 2103 | ✅ | 32.250 | S | 68 | 57 s | 0 | 59 |
| 1-3 | 3103 | ✅ | 31.950 | S | 38 | 53 s | 0 | 59 |

Rata-rata skor: 1-1 = 11.533 · 1-2 = 21.867 · 1-3 = 32.117. Tidak ada error, tidak ada softlock, FPS minimum 58 selama permainan penuh.

## Temuan
1. **Ambang rank terlalu rendah** — bot mendapat ±1,9–2,7× ambang S. Dengan ambang sekarang, pemain yang cukup baik hampir pasti S.
2. **Stage terlalu singkat** — 34–57 s untuk bot; target GDD §3.1 adalah 3–6 menit per stage. Pemain manusia kemungkinan 1,5–3× lebih lama, tetap di bawah target.
3. **Tekanan musuh rendah untuk permainan sempurna** — bot tidak pernah terkena. Belum bisa disimpulkan "terlalu mudah" sebelum playtest manusia, karena bot mengetahui semua posisi peluru.
4. Kurva antar stage naik dengan benar (skor & durasi naik 1-1 → 1-3).
5. Performa memenuhi target (≥ 58 FPS) di skenario nyata, bukan hanya stress test.

## Usulan balancing (BELUM diterapkan — menunggu playtest manusia)
| Usulan | Detail | Alasan |
|---|---|---|
| R1. Kalibrasi rank dari skor bot | S = 85%, A = 60%, B = 35% rata-rata skor bot → 1-1: S 9.800 / A 6.900 / B 4.000 · 1-2: S 18.600 / A 13.100 / B 7.700 · 1-3: S 27.300 / A 19.300 / B 11.200 | S tetap butuh permainan nyaris sempurna |
| R2. Rank otomatis dari "par" stage (Phase E) | Hitung skor par dari total musuh × skor × multiplier realistis; ambang = fraksi par | Tidak perlu menyetel ulang manual setiap kali wave berubah |
| L1. Stage lebih panjang | 4–5 wave per stage (GDD: 3–5), jumlah musuh +30–50% per wave | Menuju 2–4 menit untuk manusia; upgrade antar-wave (Phase F) butuh lebih banyak jeda wave |
| P1. Tekanan sedikit naik (hanya bila playtest manusia bilang mudah) | Kokus 70 → 80 px/s, interval tembak virus 2,2 → 1,8 s | Menghindari menaikkan kesulitan berdasarkan bot saja |

## Berikutnya
Playtest manusia memakai [playtest-checklist.md](playtest-checklist.md), lalu putuskan usulan mana yang diterapkan dan jalankan ulang `npm run playtest:bot` untuk membandingkan.

## Umpan balik playtest manusia (2026-12-01)
- Gameplay (kontrol, kesulitan, alur) dinilai **sudah aman** oleh pengguna; tidak ada bug yang dilaporkan.
- Prioritas perbaikan: **asset visual dan UI** (art placeholder & menu teks).
- Keputusan: angka kesulitan (L1, P1) **tidak diubah** sekarang. Kalibrasi rank (R1/R2) ditunda ke Phase E bersama penambahan wave & boss.
