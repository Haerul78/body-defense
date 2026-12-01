# Body Defense — Laporan Phase A (Foundation)

> Tanggal: 2026-12-01. Status legenda mengikuti addendum A: ✅ terverifikasi (dijalankan di mesin ini) · 🧪 belum diuji · ❓ asumsi.

## Ringkasan
Project dibuat di `[folder project]` dengan Phaser 4.2.1 + TypeScript 6.0 + Vite 8. Semua scene placeholder
dapat dinavigasi, layanan inti (save, event bus, input, audio, registry animasi) tersedia, dan **keempat spike
verifikasi lulus** — termasuk rantai penuh `.pxo` asli Pixelorama → CLI headless → konverter → Phaser 4.2.1.

## Acceptance criteria Phase A (roadmap §7)
| Kriteria | Hasil |
|---|---|
| `npm run dev/build/test` lulus | ✅ `npm run check`: tsc, eslint, prettier, 25 unit test, build produksi (JS 1,39 MB / 364 KB gzip) |
| Semua scene bisa dinavigasi | ✅ e2e: Title → CharacterSelect → WorldMap → Game (+HUD) lewat klik; Settings, Codex, Pause, Result, AssetPreview |
| Skala benar di 100% / 125% / 150% DPI | ✅ e2e SPIKE-2 (4 konfigurasi layar) |
| Save tersimpan setelah reload | ✅ e2e: progres stage 1-1 bertahan setelah reload (IndexedDB) |
| `git init` lokal tanpa remote/push | ✅ branch `main`, tanpa remote; `.gitattributes` menjaga line ending LF |
| Skill Phase A + Playwright MCP | ✅ draf 4 skill; `.mcp.json` dibuat 🧪 (koneksi MCP belum diuji di sesi baru) |

## Hasil spike
| Spike | Hasil | Bukti |
|---|---|---|
| SPIKE-1: `load.aseprite` + animasi di Phaser 4.2.1 | ✅ Lulus. Tekstur termuat, 2 animasi terdaftar dengan durasi per frame [100,150] dan [80,80], `repeat` −1 (idle) / 0 (hit) | `tests/e2e/spike.spec.ts`, scene `AssetPreview` |
| SPIKE-2: kanvas utuh di DPI 125% (masalah jendela 1200×1000 versi Java) | ✅ Lulus di 1536×864@1.25, 1366×768@1, 1280×720@1.5, 800×900 — kanvas 16:9 utuh di viewport | `tests/e2e/spike.spec.ts` |
| SPIKE-3: konverter `.pxo` → JSON Aseprite | ✅ Logika lulus: output konverter **identik** dengan fixture yang lulus SPIKE-1; menolak profil ekspor non-strip, tag rusak, dan PNG berukuran salah. Format `data.json` & layout strip diverifikasi dari source Pixelorama v1.2.4 | `tools/lib/pxo.ts`, `tests/unit/pxo.test.ts` |
| SPIKE-4: `.pxo` asli → Pixelorama CLI headless (Windows) → konverter → Phaser | ✅ Lulus. `.pxo` dibuat di GUI Pixelorama v1.2.4 (32×32, 4 frame, tag `idle` 1–2 & `hit` 3–4, frame 2 = 1,5×). Ekspor `--headless --quit -- <pxo> --spritesheet -o <png>`: exit 0, 5,4 s; PNG 128×32 cocok dengan perkiraan konverter; tiap frame tidak kosong, alpha biner. Durasi [167, 250, 167, 167] ms (6 fps × pengali) dan tag terbaca benar di Phaser | `tools/spike/pixelorama-spike.ts`, `art-source/spike/spike.pxo`, e2e SPIKE-4 |

### Koreksi asumsi addendum A.2 (dari SPIKE-4)
| Asumsi | Hasil nyata |
|---|---|
| Ekspor headless di Windows menulis file & keluar bersih ❓ | ✅ Ya — exit code 0, ±4–6 detik per panggilan (sebagian besar waktu startup Godot) |
| Output konsol tidak terlihat di PowerShell ❓ | ✗ **Salah** — stdout terbaca saat di-redirect (versi, info platform) |
| stderr bersih | ✗ Ada ±6 baris `ERROR: ... shader_compiler.cpp` dari renderer Dummy mode headless; tidak memengaruhi hasil ekspor (abaikan, tapi tetap cek file output) |
| CLI dapat membuat/menyimpan `.pxo` | ✗ Tidak — CLI hanya mengekspor. `.pxo` selalu dibuat di GUI (atau impor `.aseprite` di GUI) |
| Pixelorama terdaftar di Start menu | ✗ Versi portable tidak terdaftar; untuk computer use, akses diminta dengan path lengkap `Pixelorama.exe` |
| Nilai default proyek baru | fps = 6 (bukan 10/12) → durasi dasar 167 ms; atur fps proyek sesuai spesifikasi animasi di Phase C |

## Temuan baru selama Phase A
1. **TypeScript 7.0 (npm `latest`) belum didukung typescript-eslint 8.74** (`typescript >=4.8.4 <6.1.0`) → dikunci ke TS **6.0.3**. (TDR-21)
2. **`Keyboard.JustDown` kehilangan tap yang turun-naik dalam satu frame** di Phaser 4.2.1 (terbukti oleh e2e: `press('Escape')` tidak membuka pause). `InputManager` kini me-latch aksi dari event `keydown` per frame — penting untuk dash. (TDR-22)
3. `anims.createFromAseprite` bawaan memakai nama tag mentah (global) sehingga `idle` milik dua karakter akan bentrok, dan tidak mengatur `repeat` → dibuat `registerAsepriteAnimations` (key `<texture>_<tag>`, repeat per tag) yang meniru logika durasi Phaser 4.2.1.
4. Vite 8 memakai Rolldown: opsi `rollupOptions.output.manualChunks` berbentuk objek tidak didukung → dihapus (Phaser tetap satu chunk).
5. Template resmi tidak dipakai langsung: scaffold ditulis manual (konfigurasi setara template + versi terbaru), sehingga tidak ada kode contoh yang perlu dibersihkan.

## Yang dibuat
| Area | File |
|---|---|
| Konfigurasi | `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.prettierrc.json`, `playwright.config.ts`, `.mcp.json`, `CLAUDE.md` |
| Scene | `src/scenes/` — Boot, Preload, Title, CharacterSelect, WorldMap, Game, HUD, Pause, Result, Settings, Codex, AssetPreview |
| Inti (tanpa Phaser) | `src/core/EventBus.ts`, `src/core/save/SaveData.ts` |
| Manager | `src/managers/` — SaveManager (IndexedDB → localStorage → memory), InputManager, AudioManager, AnimationRegistry, services |
| Debug/test API | `src/debug.ts` (`window.__BD__`) |
| Tools | `tools/doctor.mjs`, `tools/pxo-to-aseprite-json.ts` + `tools/lib/pxo.ts`, `tools/spike/make-aseprite-fixture.mjs` |
| Test | `tests/unit/` (4 file, 25 test), `tests/e2e/` (9 test) |
| Skill | `.claude/skills/bd-phaser-dev`, `bd-game-design`, `bd-testing-optimization`, `bd-asset-qc` (kerangka) |
| Referensi | `docs/vendor/phaser-skills/` (29 skill resmi Phaser v4.2.1, MIT, tidak diubah) |

## Status tool (`npm run doctor`)
Ada: node 24.11, git 2.51, ffmpeg 8.1, uvx 0.9, Pixelorama 1.2.4 (portable, via `PIXELORAMA_PATH`). Belum ada (dibutuhkan Phase C/F): ImageMagick, oxipng, rfxgen; LibreSprite opsional.

## Belum dilakukan / terbuka
- Skill draf belum melalui eval with/without-skill (alur skill-creator) — dijadwalkan sebelum dipakai intensif.
- Koneksi Playwright MCP dari `.mcp.json` belum diuji (aktif di sesi Claude Code berikutnya setelah disetujui pengguna).
- Pixelorama v1.2.4 portable ada di `%LOCALAPPDATA%\Programs\Pixelorama-1.2.4\` (SHA-256 terverifikasi); belum ada di PATH — set `PIXELORAMA_PATH` agar `npm run doctor` mendeteksinya.
- Keputusan §2.6 (generator AI, editor, anggaran) masih menunggu pengguna — wajib sebelum Phase C.
