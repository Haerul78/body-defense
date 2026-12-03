# Laporan Phase H — persiapan rilis (tanpa publikasi)

Tanggal: 2026-12-03. Menyiapkan bahan rilis di [roadmap](07-development-roadmap.md) Phase H. **Tidak ada yang
dipublikasikan, diunggah, atau di-push**; tidak ada akun atau repo yang dibuat.

## Bahan yang tersedia
| Bahan | Lokasi | Cara membuat ulang |
|---|---|---|
| Paket web (`index.html` di akar zip) | `release/body-defense-0.1.0-web.zip`, 115 berkas, 5,45 MB | `npm run release:zip` |
| 9 screenshot 1280×720 dari build produksi | `release/media/01…09-*.png` | `npm run release:media` |
| GIF cuplikan 12 detik, 640×360 (2,6 MB) | `release/media/cuplikan.gif` | sama; butuh ffmpeg di PATH |
| Sampul 630×500 | `art-source/marketing/export/cover-630x500.png` | `npm run release:art` |
| Ikon 48 dan 192 px | `art-source/marketing/export/icon-*.png` | sama |
| Teks halaman (id + en), isian formulir itch.io | [release/halaman-rilis.md](release/halaman-rilis.md) | - |

`release/` tidak di-commit (bisa dibuat ulang). Screenshot dan GIF digerakkan bot dengan pemain kebal dan progres
penuh di browser sementara; GIF tidak bersuara.

## Perubahan pada build
- Build menyertakan `THIRD-PARTY-LICENSES.txt` (Phaser MIT, idb-keyval Apache-2.0 beserta teks lengkapnya, dan
  `CREDITS.md`). Sebelumnya teks lisensi pustaka tidak ikut sama sekali karena komentarnya dibuang saat minify.
- `CREDITS.md`: idb-keyval yang belum tercantum ditambahkan.

## Pemeriksaan
- `npm run check` lulus (234 unit test).
- `npm run test:release` **40/40** di Chromium, Chrome, Edge, Firefox, WebKit uji (test baru: teks lisensi ikut build; ikon termuat
  lewat jalur relatif).
- Isi zip dibandingkan berkas per berkas dengan `dist/`: sama persis, tanpa bahan uji.
- e2e tidak dijalankan ulang: kode game (`src/`) tidak berubah sejak run 154/154.

## Ikon dan sampul: disetujui (2026-12-03)
Pengguna menyetujui keduanya di chat. Ikon dipasang lewat siklus asset (`app_icon`, status `integrated`) ke
`public/assets/icons/` dan dirujuk di `index.html`; sampul tetap di `art-source/marketing/export/` karena hanya
dipakai di halaman rilis.

## Menunggu keputusan pengguna
- **Nama pembuat** di halaman rilis, dan apakah anggota kelompok tugas besar aslinya disebut.
- **Tempat terbit** (itch.io atau GitHub Pages). Keduanya perlu akun milik pengguna; unggah dan publikasi dilakukan
  atau disetujui pengguna.
- **Nomor versi:** `package.json` masih 0.1.0; roadmap menyebut rilis v1.0.

## Batasan yang sebaiknya tetap tertulis di halaman rilis
Tidak mendukung layar sentuh; Safari asli dan gamepad fisik belum diuji; playtest baru satu orang; fakta
Ensiklopedia belum ditinjau tenaga medis; World 2 belum punya musik sendiri. Rincian di
[laporan kandidat rilis](18-release-candidate.md).
