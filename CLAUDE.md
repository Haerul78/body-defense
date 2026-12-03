# Body Defense — panduan untuk Claude Code

Game web top-down twin-stick shooter pixel art bertema sistem imun. Remake dari tugas besar Java Swing
(project lama **read-only**, jangan diubah: `[folder proyek Java lama]`).

## Sumber kebenaran

- Rencana & keputusan: `docs/` — mulai dari `docs/README.md`. **`docs/10-addendum-a.md` mengalahkan dokumen 01–09** bila berbeda.
- Hasil Phase A & status spike: `docs/11-phase-a-report.md`. Hasil Phase B: `docs/12-phase-b-report.md`.
- Data gameplay (Phase B+): `src/data/*.json` — angka balancing tidak di-hard-code.

## Stack (terkunci)

Phaser **4.2.1** (Phaser 4, bukan 3 — tidak ada postFX/pipeline; pakai Filters) · TypeScript **6.0** strict
(TS 7 belum didukung typescript-eslint) · Vite 8 · Arcade Physics · idb-keyval · Vitest · Playwright.
Resolusi logis 640×360, `pixelArt: true`, `Scale.FIT`.

## Perintah

| Tujuan                        | Perintah                                                    |
| ----------------------------- | ----------------------------------------------------------- |
| Dev server                    | `npm run dev` (http://localhost:5173, debug API aktif)      |
| Semua pemeriksaan             | `npm run check` (typecheck, lint, format, unit test, build) |
| Unit test                     | `npm test`                                                  |
| E2E + spike                   | `npm run test:e2e`                                          |
| Uji kandidat rilis            | `npm run test:release` (build produksi, sampai 5 browser)   |
| Bahan rilis (tanpa unggah)    | `npm run release:zip` · `release:media` · `release:art`     |
| Cek tool CLI pipeline         | `npm run doctor` (`-- --json` untuk mesin)                  |
| Konversi .pxo → JSON Aseprite | `npm run asset:export -- <file.pxo> --png <sheet.png>`      |
| Buat semua sprite prosedural  | `npm run asset:sprites` (lalu `npm run asset:qc -- --all`)  |
| Setujui/integrasikan asset    | `node tools/assets/integrate.ts approve <id> \| integrate`  |

## Aturan kerja

- Selesai mengubah kode: jalankan `npm run check`; bila menyentuh scene/alur, jalankan juga `npm run test:e2e`.
- Logika murni di `src/core/` (tanpa Phaser) dan wajib punya unit test.
- Komunikasi antar scene lewat `TypedEventBus` (`src/core/EventBus.ts`), bukan referensi langsung.
- Input hanya lewat `InputManager`; jangan polling `Keyboard.JustDown` untuk aksi (tap < 1 frame hilang di Phaser 4.2.1).
- Pendengar `keydown` yang tidak idempoten (menggeser pilihan, menambah angka) wajib lewat `onKeyDown` (`src/ui/keys.ts`): Phaser 4.2.1 kadang memancarkan event DOM yang sama berulang.
- Menu/layar berisi tombol wajib memasang `MenuNav` (`src/ui/MenuNav.ts`) agar bisa dipakai dengan keyboard dan gamepad, bukan hanya mouse.
- Teks yang tampil ke pemain tidak boleh di-hard-code: pakai `const t = tr(this)` (`src/ui/i18n.ts`) dan tambahkan kuncinya di **kedua** kamus `src/data/i18n/id.json` dan `en.json` (penanda `{nama}` harus sama). Nama upgrade/stage/boss ada di kamus, bukan di `gameplay.json`. Fakta Ensiklopedia: `codex.json` (id) dan `codex.en.json` (en), sumbernya harus identik. Layar dev (Asset Preview, Tes Boss) dikecualikan.
- Animasi didaftarkan lewat `registerAsepriteAnimations` → key `<texture>_<tag>`.
- Debug/test API: `window.__BD__` (dev, atau `?debug` di build produksi); saat bermain `window.__BD__.play()` memberi `debugState()`, `debugSpawn`, `debugSkipWave`, dll.
- Jangan menambah dependency, membuat akun, memakai layanan AI berbayar, push, atau membuat repo GitHub tanpa persetujuan pengguna.
- Asset hanya masuk `public/assets/` setelah status `approved` (siklus QC di addendum A.4); persetujuan hanya dari pengguna di chat. Asset final terdaftar di `src/assets/manifest.ts`; kredit di `CREDITS.md`.

## Skill project

`.claude/skills/`: `bd-phaser-dev`, `bd-game-design`, `bd-testing-optimization`, `bd-asset-qc` (draf Phase A).
Referensi API Phaser resmi (MIT, vendored): `docs/vendor/phaser-skills/<topik>/SKILL.md`.
