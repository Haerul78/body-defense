# Laporan Phase E — Boss & arus darah (2026-12-01)

Status: **selesai.** Mekanik diuji, dan sprite boss disetujui pengguna di chat lalu diintegrasikan
(`public/assets/sprites/boss_sepsis.*`). Tekstur sementara sudah dihapus.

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
- `npm run check` lulus; 77 unit test.
- e2e: 42 test, termasuk urutan animasi sprite boss dan batas kedip. Lulus semua dengan
  `npx playwright test --workers=2`. Run terakhir dengan 5 worker (bawaan) gagal 7 lalu 2 test, berganti-ganti,
  pada pemeriksaan yang bergantung waktu; saat itu ada aplikasi lain yang berat berjalan di mesin.
- Test lama "animasi pemain" ternyata rapuh saat 5 worker (gagal 2/30 pada kode sebelumnya) karena
  mengecek animasi 120–150 ms dari luar browser. Sekarang dicatat tiap frame di halaman: 30/30 lulus.
- FPS dengan 150 musuh, diukur sendirian 3×: 57,7 / 58,0 / 58,5 (target ≥ 58, ditinjau lagi di Phase G).
  Saat dijalankan bersama test lain (5 worker): 56,8. Setelah perubahan kedip, diukur sendirian lagi:
  58,0 / 58,3 / 58,3.
- Bot playtest: 9/9 menang, rank dikalibrasi ulang. Lihat [laporan QA](qa/2026-12-01-bot-playtest-boss.md).
- QC sprite `boss_sepsis`: 0 ERROR, 0 WARN; sheet 27,1 KB (PNG terindeks, budget 120 KB).

## Integrasi sprite
- `spawn` dan `transition` dilanjutkan `idle`; antrean animasi dikosongkan setiap ganti animasi, sehingga
  `idle` tidak menimpa `death`.
- `telegraph` masuk daftar tag yang diputar berulang.
- Tangkapan layar di game: `art-source/preview/boss-ingame.png`.

## Aksesibilitas
Batas 3 kedip/detik (addendum A.4):
- Garis telegraf boss awalnya ±4,5×/detik. Sekarang berganti tiap 180 ms (±2,8×/detik).
- Kedip putih saat boss terkena awalnya mengikuti setiap peluru (4×/detik). Sekarang berjarak minimal
  360 ms; saat ditembak terus selama 5 detik: 19 peluru kena, 10 kedip (2×/detik).
- Kedip pemain kebal (dulu ±6×/detik) dan item yang hampir hilang (dulu ±4×/detik) sekarang berganti tiap
  180 ms (±2,8×/detik), lewat `src/core/blink.ts`. Dengan **Kurangi kilatan** aktif, keduanya redup tetap
  tanpa kedip. Diuji di `tests/unit/blink.test.ts` dan `tests/e2e/visuals.spec.ts`.
- Kedip putih kena tembak pada musuh dan boss berjarak minimal 360 ms per sprite. Dengan **Kurangi
  kilatan** aktif, sprite hanya menggelap sebentar. Diuji di `tests/e2e/flash.spec.ts`: ±11 peluru kena
  dalam 3 detik menghasilkan 6 kedip.

## Belum selesai / terbuka
- Sel darah merah sebagai **rintangan** bergerak (GDD §3.8) belum dibuat; sel darah merah masih hiasan.
- Tidak ada item pemulih yang dijamin muncul selama pertarungan boss.
- Batas kedip kena tembak berlaku per sprite; belum ada batas gabungan untuk banyak musuh sekaligus.
- Suite e2e rapuh terhadap beban mesin pada 5 worker. Pilihan: batasi `workers` di `playwright.config.ts`.
- Kesulitan boss belum diuji pemain manusia.
