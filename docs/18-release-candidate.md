# Laporan Phase G — kandidat rilis (optimisasi & pengujian)

Tanggal: 2026-12-03. Melanjutkan [laporan World 2](17-phase-g-report.md) dengan sisa Phase G di
[roadmap](07-development-roadmap.md): ukuran unduhan, FPS, uji build produksi dan browser, serta checklist QA.

## Umpan balik pemain
Setelah World 2 dipasang, pengguna menilai di chat: "sudah cukup menantang". Angka balancing tidak diubah.

## Yang diperbaiki
| Temuan | Perbaikan | File |
|---|---|---|
| Pindah tab atau jendela **tidak menjeda** game: permainan tetap berjalan saat jendela kehilangan fokus | Jeda otomatis saat blur atau tab disembunyikan; tidak membuka jeda di layar upgrade, hasil, atau menu | `scenes/Game.ts` (`pauseWhenUnfocused`) |
| Petunjuk kontrol tidak menyebut **Q**, teksnya hard-code, dan hilang setelah 6 detik | Teks pindah ke kamus (`game.controls`), nama stage di baris sendiri, dan daftar kontrol juga tampil di layar Jeda | `Game.ts`, `overlays.ts`, `data/i18n/` |
| Build produksi ikut membawa bahan uji pipeline (`assets/spike`) | Dibuang saat build | `vite.config.ts` |
| Tidak ada ikon: browser meminta `/favicon.ico` yang tidak ada | Ikon kosong (`data:,`); ikon bergambar menyusul di Phase H | `index.html` |
| Di browser tanpa Web Audio (ditemukan lewat WebKit uji) game **macet di layar muat**: Phaser beralih ke HTML5 Audio dan berkas bunyi tidak pernah selesai dimuat | Audio tidak dimuat bila Web Audio tidak ada; game berjalan tanpa suara. Test e2e baru (mutasi: tanpa pengaman → gagal) | `assets/audioAssets.ts`, `tests/e2e/audio.spec.ts` |

## Uji kandidat rilis (`npm run test:release`)
Membangun ulang, menyajikan `dist/` lewat `vite preview`, lalu menjalankan 6 test di Chromium bawaan Playwright,
Chrome dan Edge yang terpasang di mesin pengembang, serta Firefox 159 dan WebKit 27.2 uji Playwright
(diunduh 2026-12-03 dengan persetujuan pengguna; `npx playwright install firefox webkit`): **30/30 lulus**.

| Ukuran | Hasil | Target roadmap |
|---|---|---|
| Unduhan pertama (isi tanpa kompresi, satu format audio) | **4,00 MB**, 81 berkas (WebKit uji: 1,91 MB karena tanpa audio) | < 10 MB |
| Berkas JavaScript | 1,52 MB (403 kB gzip), hampir seluruhnya Phaser | - |
| FPS di 6 stage dan 2 boss (5 detik tiap kali, headless, skala layar 1x, menembak terus, kebal) | Chromium, Chrome, Edge, Firefox 58,4 – 61,0; WebKit 69,5 – 81,0 (tidak dibatasi 60) | 60 |
| Error konsol / berkas hilang | 0 | 0 |

Angka unduhan sebelumnya (4,14 MB, 108 berkas) ikut menghitung URL `blob:` buatan loader; kini disaring.

### Catatan WebKit
- Mesin ini **bukan Safari**. Di Windows ia tidak punya Web Audio, jadi **suara di Safari belum teruji sama sekali**.
- Ia tampaknya menggambar lewat CPU: kecepatannya turun mengikuti jumlah piksel layar (kira-kira 190 FPS di 640×360,
  90 FPS di 1280×720, 27 FPS di 1280×720 skala 2x). Karena itu uji rilis memakai skala 1x. Dugaan bahwa Safari di Mac
  berlayar Retina tidak terkena (penskalaan dikerjakan GPU) **belum dibuktikan** dan perlu dicoba di Mac sungguhan.

Yang diperiksa: muat pertama; tanpa `?debug` API debug tidak terpasang; menu produksi tanpa tombol pengembang;
semua stage dan boss; progres tersimpan setelah muat ulang; dijalankan dari subfolder (seperti itch.io atau GitHub Pages)
tanpa permintaan berjalur absolut.

FPS diukur singkat di mesin pengembang; belum mewakili perangkat lemah.

## Pemeriksaan lain
- `npm run check` lulus, 234 unit test.
- e2e penuh **154/154** (149 sebelumnya + 4 di `tests/e2e/focus.spec.ts` + 1 browser tanpa Web Audio).
- Dua run penuh sebelumnya masing-masing gagal satu test yang berbeda (NET Trap, lalu kedip musuh): keduanya mengandaikan
  game selalu berjalan secepat jam dinding, dan lulus bila diulang sendiri. Pengukurannya kini memakai jam game.
- Mutasi sengaja, keduanya tertangkap: jeda otomatis tanpa pengaman (membuka jeda di layar upgrade) dan pendengar fokus
  yang tidak dilepas saat stage ditutup.

## Checklist QA
Otomatis (sudah lulus):
- [x] Build produksi jalan di Chromium, Chrome, Edge, Firefox, dan WebKit uji tanpa error konsol
- [x] Unduhan di bawah 10 MB
- [x] Progres tersimpan setelah muat ulang
- [x] Jeda otomatis saat kehilangan fokus
- [x] Opsi "Kurangi kilatan" dan "Guncangan layar" ada di Pengaturan; kilatan diuji maksimal 3 per detik

Belum dilakukan:
- [ ] **Safari asli** (Mac): audio dan FPS di layar Retina; WebKit uji di Windows tidak bisa menggantikannya
- [ ] Gamepad fisik (selama ini gamepad tiruan)
- [ ] Audio didengar di build produksi pada perangkat sungguhan
- [ ] Perangkat berlayar sentuh: **tidak didukung** (belum ada kontrol sentuh); perlu disebut di halaman rilis
- [ ] Playtest beberapa orang (roadmap Phase E meminta 3 pemain); sejauh ini satu orang
- [ ] Peninjauan fakta Ensiklopedia oleh tenaga medis
- [ ] Musik World 2

## Berikutnya (Phase H)
Halaman rilis (itch.io atau GitHub Pages), key art, ikon, dan trailer. Publikasi, pembuatan akun atau repo, dan push
memerlukan persetujuan pengguna.
