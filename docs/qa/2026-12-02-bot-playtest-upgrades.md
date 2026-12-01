# QA — Bot playtest dengan upgrade antar-wave (2026-12-02)

Perintah: `npm run playtest:bot`. 3 stage × 3 seed, Chromium headless, berurutan (10,9 menit).
Pembanding: [sebelum upgrade](2026-12-01-bot-playtest-boss.md).

Bot memilih upgrade bergiliran menurut seed (bukan pilihan terbaik). Selebihnya sama, dan tetap lebih unggul
dari manusia: bidikan sempurna dan tahu posisi semua peluru.

## Hasil
| Stage | Seed | Menang | Skor | Durasi | Damage | FPS min | Upgrade |
|---|---|---|---|---|---|---|---|
| 1-1 | 1101 | ✅ | 17.450 | 47 s | 0 | 57 | Kuat, Tembus, Kilat |
| 1-1 | 2101 | ✅ | 17.650 | 49 s | 0 | 58 | Tembak Cepat, Tembus, Lincah |
| 1-1 | 3101 | ✅ | 15.650 | 50 s | 0 | 58 | Ganda, Lincah ×2 |
| 1-2 | 1102 | ✅ | 33.000 | 59 s | 0 | 57 | Kuat, Lincah, Daya Tarik |
| 1-2 | 2102 | ✅ | 33.750 | 61 s | 0 | 58 | Kuat, Membran, Dash |
| 1-2 | 3102 | ✅ | 29.950 | 59 s | 0 | 58 | Kuat, Tembus, Lincah |
| 1-3 | 1103 | ✅ | 48.100 | 99 s | 2 | 58 | Kuat, Tembus, Kilat, Daya Tarik |
| 1-3 | 2103 | ✅ | 51.200 | 94 s | 0 | 58 | Kuat, Tembus, Membran, Dash |
| 1-3 | 3103 | ✅ | 47.100 | 111 s | 0 | 58 | Tembus, Lincah, Daya Tarik ×2 |

## Perbandingan
| Stage | Rata-rata skor lama | Sekarang | Durasi lama | Sekarang |
|---|---|---|---|---|
| 1-1 | 17.750 | 16.917 (−5%) | 49–50 s | 47–50 s |
| 1-2 | 33.717 | 32.233 (−4%) | 63–64 s | 59–61 s |
| 1-3 | 49.050 | 48.800 (−1%) | 110–111 s | 94–111 s |

- Boss: 27, 28, dan 38 detik (sebelumnya 39–40). Dua run tercepat memakai Granula Kuat. Semua mencapai fase 3,
  tanpa hati yang hilang selama boss.
- Selisih skor kecil dibanding variasi antar-seed. Dengan 3 run per stage, penyebabnya tidak bisa
  disimpulkan.

## Kalibrasi rank (diterapkan)
S = 85%, A = 60%, B = 35% rata-rata skor bot, dibulatkan ke ratusan (`src/data/stages.json`).

| Stage | S | A | B |
|---|---|---|---|
| 1-1 | 14.400 | 10.200 | 5.900 |
| 1-2 | 27.400 | 19.300 | 11.300 |
| 1-3 | 41.500 | 29.300 | 17.100 |

Rank pada log run ini (semua S) masih dihitung dengan ambang sebelumnya.
