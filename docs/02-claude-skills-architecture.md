# Body Defense — 2. Claude Skills Architecture

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.

Dirancang mengikuti panduan `skill-creator` (progressive disclosure: frontmatter → SKILL.md < 500 baris → `references/`
& `scripts/` dimuat bila perlu; deskripsi "pushy" agar terpicu; setiap skill diuji dengan 2–3 eval case sebelum dipakai).
**Belum ada skill yang dibuat** — bagian ini hanya desain.

### 2.1 Prinsip
1. **Tiga lapis integrasi**: *Skill* = workflow, aturan, dan validasi · *scripts/* = langkah deterministik (validasi sprite, packing, normalisasi audio) · *CLI/MCP* = mengendalikan aplikasi eksternal. Skill tidak menebak hasil aplikasi — ia memanggil tool lalu memvalidasi output dengan skrip.
2. **Sumber kebenaran tunggal di `docs/` dan `src/data/`** (GDD, art bible, palet, asset matrix, JSON gameplay). Skill merujuk, tidak menyalin.
3. **Pakai ulang skill resmi Phaser** (`phaserjs/phaser/skills/`, MIT) — disalin dengan versi terkunci ke `.claude/skills/vendor-phaser/` (atau dirujuk) agar pengetahuan engine selalu sesuai v4.2.1.
4. **Gerbang biaya**: skill yang memanggil MCP berbayar (Retro Diffusion, PixelLab, ElevenLabs) wajib estimasi biaya → minta persetujuan pengguna → baru generate. Kunci API ada di environment pengguna, tidak pernah di-commit; pengguna yang memasukkannya sendiri.
5. **Catatan lisensi otomatis**: setiap asset yang dihasilkan/diimpor dicatat di `docs/asset-ledger.json` (sumber, tool, paket langganan, tanggal, lisensi) → dirender ke `CREDITS.md`.
6. Lokasi: `[folder project]\.claude\skills\` (ikut git). MCP project di `.mcp.json` (tanpa secret).

### 2.2 Peta skill & dependensi
```
           bd-game-design ──(data JSON, spesifikasi)──┐
                │                                     ▼
   ┌────────────┼─────────────┬──────────────┐   bd-phaser-dev ◄─── vendor-phaser (skill resmi)
   ▼            ▼             ▼              ▼        ▲
bd-pixel-   bd-environment  bd-vfx       bd-audio     │
character      -art            │              │        │
   ▼            │              │              │        │
bd-sprite-      │              │              │        │
animation       │              │              │        │
   └────────────┴──────► bd-asset-integration ◄┘───────┘
                                 │
                     bd-testing-optimization (memeriksa semua output)
```

### 2.3 Spesifikasi per skill
> ✎ Digantikan oleh **A.5** (12 skill berlapis: generate / edit / QC / integrate dipisah). Tabel ini dipertahankan untuk detail workflow per peran; tool AI & editor mengikuti A.2/A.3.
| # | Skill | Tujuan | Kemampuan | Tools & repo pendukung | Integrasi | Workflow | Input → Output | Validasi |
|---|---|---|---|---|---|---|---|---|
| 1 | **bd-phaser-dev** (Phaser Game Developer) | Menulis kode gameplay sesuai §6 | Scene, entity, komponen, system, pooling, input, Filters v4, save, i18n | phaser 4.2.1, skill resmi Phaser, Vitest, ESLint, TS | CLI (`npm`, `tsc`) — tanpa MCP | Baca GDD/TDR & data → rancang perubahan kecil → implement → unit test → typecheck/lint → serahkan ke skill 9 untuk playtest | Tiket fitur/bug → kode TS + test + catatan perubahan | `tsc --noEmit`, `eslint`, `vitest`, `vite build` lulus; tidak ada `new` di loop panas (lint rule/grep) |
| 2 | **bd-game-design** (Game Designer) | Menjaga GDD & data gameplay | Desain musuh/boss/wave/upgrade, kurva kesulitan, kalkulator balancing (DPS, time-to-kill, kepadatan wave), fakta kesehatan bersumber | `scripts/balance.ts`, skema JSON (zod), `docs/gdd.md` | CLI (node) | Usulan → perbarui GDD → perbarui `src/data/*.json` → jalankan validasi & kalkulator → laporan dampak balancing | Ide/feedback playtest → GDD diff + JSON + ringkasan angka | Skema JSON valid; tiap fakta punya `source`; TTK/DPS dalam rentang target |
| 3 | **bd-pixel-character** (Pixel Art Character Artist) | Karakter/musuh/boss konsisten dengan art bible | Character sheet, generate base sprite, varian, palet lock, cleanup | Retro Diffusion MCP (utama), PixelLab MCP (humanoid), ComfyUI + comfy-mcp (gratis, opsional), proper-pixel-art / unfake.js, ImageMagick, aseprite-mcp | **MCP** (generate & edit) + **CLI** (cleanup) | Baca spesifikasi §4.4 → susun prompt dari art bible → **estimasi biaya & minta izin** → generate 3–4 varian → pengguna memilih → snap grid → remap Resurrect 64 → outline/cleanup via aseprite-mcp → simpan `.aseprite` di `art-source/` | ID karakter + spesifikasi → `art-source/<id>/<id>.aseprite` + character sheet PNG + entri ledger | `validate_sprite`: ukuran tepat, hanya warna palet, alpha biner, outline 1 px, pivot tengah; lembar kontak disetujui pengguna |
| 4 | **bd-sprite-animation** (Sprite Animation Specialist) | Animasi sesuai matriks frame | Idle/move/dash/attack/hit/death/spawn, layer mata 8 arah, timing, loop | Retro Diffusion animations / PixelLab `animate_character`, aseprite-mcp (tag, onion-skin, timing), Aseprite CLI; Rigby2D hanya untuk boss/cutscene bila disetujui | **MCP** + **CLI** | Ambil frame idle final sebagai referensi → generate/gambar frame → cleanup seperti skill 3 → beri tag sesuai konvensi → ekspor `--format json-hash --list-tags` → pratinjau GIF | `.aseprite` karakter → PNG sheet + JSON atlas + GIF pratinjau | Nama tag & jumlah frame cocok spesifikasi; ukuran frame konstan; palet; frame pertama/terakhir loop mulus |
| 5 | **bd-environment-art** (Pixel Art Environment Artist) | Tileset & arena organ | Tileset 16×16 (autotile/Wang), prop animasi, latar parallax, peta Tiled | Retro Diffusion / PixelLab (tileset), Aseprite/Pixelorama, Tiled | **MCP** + **CLI** + GUI (Tiled oleh pengguna/Claude via JSON) | Palet organ → draft tileset → cleanup → susun peta Tiled → uji muat di Phaser | Brief organ → tileset PNG + `.tmj` + prop | Tile tanpa sambungan terlihat; palet; JSON Tiled termuat (`load.tilemapTiledJSON`) tanpa error |
| 6 | **bd-vfx** (VFX Artist) | Game feel & efek | Preset partikel, Filters (Glow, Blocky, GradientMap), modul `Juice` (shake, hit-stop, flash, damage number), efek lingkungan | Phaser 4 particles & Filters, skill resmi `particles`/`filters-and-postfx`, aseprite-mcp untuk sprite VFX, rex filters (opsional) | Kode + MCP (sprite) | Event gameplay → pilih efek dari katalog → buat preset data → pasang → ukur performa | Daftar event → `src/vfx/presets.ts` + sprite VFX | Batas partikel & FPS (skill 9); opsi "kurangi kilatan/shake" dihormati (keamanan fotosensitif) |
| 7 | **bd-audio** (Audio Designer) | SFX & musik berlisensi aman | Generate SFX berbasis preset, variasi pitch, mixing, normalisasi loudness, audio sprite, katalog musik | rfxgen CLI, jsfxr, ChipTone, BeepBox/FamiStudio (pengguna/GUI), ffmpeg; ElevenLabs MCP (opsional, berbayar) | **CLI** (+ MCP opsional) | Daftar event audio → preset `.rfx`/JSON → render batch → normalisasi → encode OGG+M4A → audio sprite JSON → ledger | Event list → `public/assets/audio/*` + preset sumber | Loudness target (±−16 LUFS), peak < −1 dBTP, ukuran file, lisensi tercatat |
| 8 | **bd-asset-integration** (Game Asset Integration) | Asset masuk game dengan rapi | Packing atlas, optimasi PNG, asset pack per scene, `AssetKeys.ts` bertipe, registrasi animasi, ledger → CREDITS | Aseprite CLI, free-tex-packer-core, oxipng, skrip `build-assets` | **CLI** | Kumpulkan output skill 3–7 → pack → optimasi → generate pack JSON & keys → jalankan validasi manifest | Folder `art-source/`, audio → `public/assets/**` + `src/assets/AssetKeys.ts` + `CREDITS.md` | Setiap key di kode ada file-nya & sebaliknya; atlas ≤ 2048²; total unduhan < 10 MB; ledger lengkap |
| 9 | **bd-testing-optimization** (Game Testing & Optimization) | Kualitas & performa | Unit/e2e test, playtest terotomasi, deteksi error konsol, pengukuran FPS & memori, ukuran bundle, checklist regresi bug versi Java | Vitest, Playwright, **Playwright MCP**, Chrome Performance | **MCP** (playtest interaktif) + **CLI** (CI) | Build → buka game via Playwright MCP → jalankan skenario (gerak, tembak, menang/kalah, pause, retry) → tangkap screenshot, konsol, `game.loop.actualFps` → laporan + tiket ke skill 1 | Build/commit → laporan QA + screenshot + tiket bug | 0 error konsol; ≥ 58 FPS rata-rata di skenario 150 entitas; semua test lulus; checklist 7 bug lama tidak terulang |

### 2.4 Dependensi eksternal & keputusan akun
> ✎ Versi final ada di A.6 "Dependensi final" (Pixelorama wajib, Aseprite/PixelLab/RD opsional).
| Dependensi | Dipakai skill | Wajib? | Biaya | Alternatif gratis |
|---|---|---|---|---|
| Node.js + npm | 1, 2, 7, 8, 9 | Ya | Gratis | — |
| Aseprite (binary) | 3, 4, 8 (+aseprite-mcp) | Disarankan | ±$20 ⚠ / compile sendiri | Pixelorama CLI (tanpa MCP) |
| ImageMagick, oxipng, `uv` (proper-pixel-art) | 3, 4, 8 | Ya | Gratis | — |
| Retro Diffusion akun + saldo | 3, 4, 5 | Opsional (dianjurkan) | Bayar per pakai | ComfyUI (GPU) / manual |
| PixelLab langganan | 3, 4 | Opsional | ±$12/bln ⚠ | Retro Diffusion / manual |
| rfxgen, ffmpeg | 7 | Ya | Gratis | jsfxr |
| ElevenLabs berbayar | 7 | Opsional | $6+/bln | rfxgen/ChipTone/BeepBox |
| Playwright MCP | 9 | Ya | Gratis | Playwright CLI saja |
| Rigby2D | 4 (boss/cutscene) | Opsional, ditunda | Gratis | Spine (berbayar) |

### 2.5 Urutan pembuatan skill (selaras roadmap)
- **Phase A**: vendor-phaser, bd-phaser-dev, bd-game-design, bd-testing-optimization, kerangka bd-asset-integration.
- **Phase C**: bd-pixel-character, bd-sprite-animation, bd-environment-art, bd-asset-integration lengkap.
- **Phase D**: bd-vfx · **Phase F**: bd-audio.
Setiap skill: draf SKILL.md + `scripts/` → 2–3 eval case (`evals/`) → uji with/without skill → review pengguna → revisi.

### 2.6 Keputusan yang dibutuhkan dari pengguna sebelum Phase C
1. ✎ Generator AI: PixelLab utama + RD sekunder (disarankan, setelah uji ±$5), salah satu saja, atau gratis (ComfyUI/manual)?
2. ✎ Editor: Pixelorama gratis (disarankan) atau membeli Aseprite?
3. Batas anggaran bulanan untuk generasi AI (skill akan berhenti dan bertanya saat mendekati batas).
