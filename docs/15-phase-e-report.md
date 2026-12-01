# Laporan Phase E — Boss & arus darah (2026-12-01)

Status: **mekanik selesai dan diuji; sprite boss menunggu persetujuan pengguna.** Sampai disetujui, game
memakai tekstur sementara (`src/world/bossPlaceholder.ts`).

## Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Boss Koloni Sepsis | State machine murni 3 fase (ambang 66% / 33%) | `src/core/boss.ts`, `src/entities/Boss.ts` |
| Arus darah | Siklus tenang → peringatan → deras | `src/core/current.ts`, `src/world/currentFx.ts` |
| Data | Pola boss, parameter arus, validasi skema | `src/data/gameplay.json`, `src/data/stages.json`, `src/core/data/schema.ts` |
| Wave | +1 wave per stage (sekarang 4) | `src/data/stages.json` |
| HUD | HP bar boss dengan penanda fase, label wave `BOSS` | `src/scenes/overlays.ts` |
| Sprite boss | Generator prosedural 96×96, 7 tag, 45 frame | `tools/sprites/generate-boss.ts` |
| Pratinjau | `AssetPreview` mode `boss` (membaca `art-source/`) | `src/scenes/AssetPreview.ts` |

Tombol dev **Tes Boss** di layar Title langsung memulai pertarungan boss 1-3.

## Boss (GDD §3.7)
HP 120, kontak = 1 hati.

| Fase | Pola |
|---|---|
| 1 | Mengejar → cincin 8 peluru → jeda |
| 2 | Mengejar → memanggil 4 kokus → mengejar → cincin 8 peluru → jeda |
| 3 | Dash 2× (arah dikunci saat telegraf) → cincin 16 peluru → jeda |

- Setiap serangan didahului telegraf ≥ 500 ms. Validasi data menolak pola yang melanggar, juga fase tanpa jeda.
- HP tertahan di ambang fase, sehingga satu ledakan damage tidak bisa melompati fase.
- Boss kebal saat intro dan transisi. Peluru musuh dibersihkan saat ganti fase dan saat boss mati.

## Arus darah (GDD §3.8)
Dipakai di 1-2 (ke kanan, 55 px/s) dan 1-3 (ke kiri, 60 px/s). Siklusnya 7 s tenang, 1,2 s peringatan,
4 s deras. Dorongan ke musuh 70%, ke item 80%. Peluru dan boss tidak terdorong.

## Regresi versi Java yang diuji
- Satu peluru = tepat satu damage (dulu damage boss ganda).
- Menyentuh boss = 1 hati dan perisai menyerap (dulu mati instan).
- Menang menghentikan peluru dan musuh, lalu menyimpan progres.

## Hasil pemeriksaan
- `npm run check` lulus; 72 unit test.
- `npm run test:e2e`: 35 test lulus.
- FPS dengan 150 musuh, diukur sendirian 3×: 57,7 / 58,0 / 58,5 (target ≥ 58, ditinjau lagi di Phase G).
  Saat dijalankan bersama test lain (5 worker): 56,8.
- Bot playtest: 9/9 menang, rank dikalibrasi ulang. Lihat [laporan QA](qa/2026-12-01-bot-playtest-boss.md).
- QC sprite `boss_sepsis`: 0 ERROR, 0 WARN; sheet 27,1 KB (PNG terindeks, budget 120 KB).

## Aksesibilitas
Garis telegraf boss awalnya berkedip ±4,5×/detik, di atas batas 3×/detik (addendum A.4). Sekarang
berganti tiap 180 ms (±2,8×/detik).

## Belum selesai / terbuka
- Sprite boss belum disetujui. Setelah disetujui: integrasi ke `public/assets/`, hapus tekstur sementara,
  sambungkan `idle` setelah animasi `spawn`/`transition` (sekarang frame terakhirnya akan tertahan), tambah
  `telegraph` ke tag looping, catat di `CREDITS.md`.
- Sel darah merah sebagai **rintangan** bergerak (GDD §3.8) belum dibuat; sel darah merah masih hiasan.
- Tidak ada item pemulih yang dijamin muncul selama pertarungan boss.
- Kedip kebal pemain (80 ms) dan kedip item yang hampir hilang (120 ms) juga melewati 3×/detik. Ini kode
  lama dari Phase B dan belum diubah.
- Kesulitan boss belum diuji pemain manusia.
