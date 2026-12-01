# Body Defense

Top-down twin-stick shooter pixel art bertema sistem imun — remake web dari tugas besar PBO (Java Swing).
Stack: Phaser 4.2.1 · TypeScript 6.0 · Vite 8 · Arcade Physics.

Status: **Phase B (Core Gameplay)** — World 1 bisa dimainkan dengan art placeholder. Lihat [docs/12-phase-b-report.md](docs/12-phase-b-report.md).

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
- Daftar kredit asset akan dibuat di `CREDITS.md` mulai Phase C.
