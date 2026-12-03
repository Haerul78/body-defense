# Body Defense

![Sampul Body Defense](art-source/marketing/export/cover-630x500.png)

Top-down twin-stick shooter pixel art bertema sistem imun — remake web dari tugas besar PBO (Java Swing).
Stack: Phaser 4.2.1 · TypeScript 6.0 · Vite 8 · Arcade Physics.

## ▶ [Mainkan sekarang](https://haerul78.github.io/body-defense/)

![Cuplikan permainan](docs/media/cuplikan.gif)

## Isi game

- **2 dunia, 6 stage, 2 boss:** Pembuluh Darah (arus deras) dan Paru-paru (napas dalam dan genangan lendir)
- **3 sel imun** dengan senjata dan jurus berbeda, **upgrade di antara gelombang**, dan **Memori Imun**
- **Ensiklopedia Patogen** berisi fakta kesehatan beserta sumbernya (bukan pengganti saran dokter)
- Bahasa Indonesia dan Inggris; keyboard + mouse atau gamepad (ponsel dan tablet belum didukung)

Kontrol: WASD gerak · mouse bidik, klik kiri tembak · Space dash · Q jurus · Esc jeda.

## Status pengembangan

**Phase H (terbit di web)** — World 1 bisa dimainkan sampai boss Koloni Sepsis, sekarang dengan upgrade antar-wave. Musuh, boss, pemain, peluru, item, lantai pembuluh darah, dan UI memakai pixel art final; efek suara, musik, Ensiklopedia Patogen, navigasi keyboard/gamepad, Memori Imun (peningkatan permanen kecil), dan bahasa Indonesia/Inggris (Pengaturan), dua sel imun dengan kemampuan aktif, dan World 2 (Paru-paru) sudah terpasang. Lihat [docs/19-phase-h-release-prep.md](docs/19-phase-h-release-prep.md), [docs/18-release-candidate.md](docs/18-release-candidate.md), [docs/17-phase-g-report.md](docs/17-phase-g-report.md), dan [docs/16-phase-f-report.md](docs/16-phase-f-report.md).

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # typecheck + lint + format + unit test + build
npx playwright install chromium   # sekali saja
npm run test:e2e
npx playwright install firefox webkit   # opsional, agar ikut diuji di bawah
npm run test:release   # build produksi di Chromium (+ Chrome, Edge, Firefox, WebKit bila ada)
npm run release:zip    # paket web di release/ (tidak mengunggah apa pun)
npm run release:media  # screenshot & GIF halaman rilis (butuh ffmpeg)
```

## Dokumen

Perencanaan lengkap (GDD, art direction, arsitektur, roadmap, keputusan teknologi): [docs/README.md](docs/README.md).

## Lisensi pihak ketiga

- Phaser — MIT. Referensi skill resmi Phaser di `docs/vendor/phaser-skills/` — MIT.
- Kredit asset & font: lihat [CREDITS.md](CREDITS.md).
