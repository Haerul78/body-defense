# Body Defense

Top-down twin-stick shooter pixel art bertema sistem imun — remake web dari tugas besar PBO (Java Swing).
Stack: Phaser 4.2.1 · TypeScript 6.0 · Vite 8 · Arcade Physics.

Status: **Phase C (pilot gratis)** — World 1 bisa dimainkan; musuh, pemain, peluru, item, dan UI sudah memakai pixel art final; lantai arena masih polos. Lihat [docs/14-phase-c-pilot-report.md](docs/14-phase-c-pilot-report.md).

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # typecheck + lint + format + unit test + build
npx playwright install chromium   # sekali saja
npm run test:e2e
```

## Dokumen

Perencanaan lengkap (GDD, art direction, arsitektur, roadmap, keputusan teknologi): [docs/README.md](docs/README.md).

## Lisensi pihak ketiga

- Phaser — MIT. Referensi skill resmi Phaser di `docs/vendor/phaser-skills/` — MIT.
- Kredit asset & font: lihat [CREDITS.md](CREDITS.md).
