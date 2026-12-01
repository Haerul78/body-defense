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
- e2e: 42 test, termasuk urutan animasi sprite boss dan batas kedip. Bawaannya sekarang 2 worker
  (`playwright.config.ts`). Hasil bergantung pada beban mesin:
  - mesin cukup longgar: 42/42 sekali, dan 41/42 dua kali karena cacat di test kedip (sudah diperbaiki);
  - mesin sibuk (game lain berjalan), setelah perbaikan: 38, 38, dan 37 dari 42; durasi 4,4–4,7 menit
    (biasanya 2,3) dan FPS 36–51. Yang gagal: pemeriksaan FPS, boss, perisai, dash, dan arus.
  - **diulang 2026-12-02 dengan commit yang sama (`0867488`): 42/42 dua kali berturut-turut**, 2,3 menit,
    FPS 57,5 dan 57,7; diukur sendirian 3×: 58,0 / 58,0 / 58,3. Karena kodenya sama, kegagalan sebelumnya
    berasal dari kondisi mesin saat itu. Aplikasi mana yang membebani tidak dipastikan.
- Cacat test kedip: bila pengamatan dimulai saat sprite sedang redup, itu dihitung sebagai kedip baru
  sehingga kadang terbaca 4/detik. Menurut jam game, jaraknya tetap 350–367 ms. Cacat ini juga salah satu
  kegagalan di run 5 worker yang sebelumnya diduga akibat beban mesin. Sekarang hanya perubahan terang → redup yang
  teramati yang dihitung: lulus 20/20 dan di ketiga run saat mesin sibuk; dengan jeda sengaja 120 ms, gagal 3/3.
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
- Suite e2e tetap rapuh bila mesin sibuk, walau 2 worker. Bila banyak test waktu/FPS gagal sekaligus,
  periksa beban mesin lalu ulangi.

## Umpan balik playtest manusia (2026-12-02)
- Pengguna sudah melawan boss dan menilainya **sudah cukup bagus**; tidak ada bug boss yang dilaporkan.
- Pengguna bingung cara membuka stage lain setelah sampai 1-3. World 1 hanya berisi 1-1 sampai 1-3, dan
  layar hasil maupun peta belum memberi tahu bahwa World 2 belum ada.
