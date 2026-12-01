# Body Defense — ADDENDUM A — Revisi Phase 2 (atas tinjauan pengguna)

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.


**Legenda status (berlaku untuk seluruh dokumen):**
✅ Terverifikasi — sumber primer dibaca (repo/kode/dokumen resmi) · 🧪 Belum diuji — klaim dari dokumentasi, belum dijalankan di mesin ini ·
📐 Rencana — keputusan desain kita, belum diuji · ❓ Asumsi — belum terverifikasi sama sekali.

### A.0 Ringkasan revisi keputusan
| Topik | Keputusan sebelumnya | Keputusan revisi | Alasan |
|---|---|---|---|
| Framework | Phaser 4.2.1 | **Tetap Phaser 4.2.1** | Phaser AE adalah engine proprietary terpisah, tanpa Arcade Physics/Aseprite/Tiled terdokumentasi (A.1) |
| Editor pixel | Aseprite (+aseprite-mcp) | **Pixelorama (gratis) + konverter `.pxo`→JSON Aseprite**; LibreSprite CLI cadangan; Aseprite opsional | Workflow tanpa membeli software; CLI headless tersedia; JSON perlu konversi (A.2) |
| Generator AI | Retro Diffusion utama | **PixelLab utama, Retro Diffusion sekunder**; gerak musuh amorf & cacing **prosedural** | Biaya per frame lebih rendah, kontrol animasi lebih lengkap; AI tidak andal untuk blob kecil (A.3) |
| Kualitas asset | Validator umum | **15 gerbang QC + QC audio, siklus status, preview wajib (3 tingkat), acceptance criteria per jenis** | A.4 |
| Skill | 9 skill | **12 skill**: 6 orkestrator peran + 4 kemampuan asset (generate/edit/QC/integrate) + 2 engineering, kontrak file bersama | A.5 |
| Roadmap | Phase A tanpa spike | Phase A + **spike verifikasi 1 hari**: Pixelorama CLI di Windows, konverter, `load.aseprite` di Phaser 4.2.1, Playwright MCP. Phase C diawali **uji AI berbayar ±$5** (dengan persetujuan) | Mengubah asumsi ❓ menjadi ✅ sebelum produksi |

### A.1 Phaser 4.2.1 vs Phaser AE
**Apa itu Phaser AE** ✅: engine **terpisah yang ditulis ulang dari nol** oleh Phaser Studio Inc. (bukan versi/plugin Phaser 4), API berbasis "verb" yang dirancang untuk LLM, 2D+3D, WebGPU-first dengan fallback WebGL 2, **tidak open source**. Arti "AE" tidak konsisten di sumber resmi ("Agentic Engine" — blog 2026-07-23; "Arcade Engine" — blog 2026-06-12). Rilis publik ±Juli 2026; CLI `@phaser-ae/cli` 0.8.1 (MIT untuk CLI saja, terbit 2026-10-15); tidak ada repo publik engine.
Sumber: [blog 2026-07-23](https://phaser.io/news/2026/07/no-you-didn-t-miss-a-3d-update), [blog 2026-06-12](https://phaser.io/news/2026/06/how-we-built-the-phaser-game-agent-with-claude-managed-agents-and-superserve), [CLI guide](https://phaser.io/cli/guide), [kernel docs](https://phaser.io/kernel/docs), [lisensi engine](https://phaser.io/polyform-shield-license), [pricing](https://www.phaser.io/pricing).

| Kriteria | Phaser AE | Phaser 4.2.1 |
|---|---|---|
| TypeScript | Kemungkinan TS (ada `typecheck`, `engine.ts` hasil generate) ❓; toolchain sendiri (`bake/build/check`), kompatibilitas Vite ❓ | TS + Vite resmi ✅ |
| Asset loading | Loader/atlas/`assets.json` ✅; **Aseprite JSON & Tiled tidak terdokumentasi** ❓; asset default di-generate AI dengan credits | Aseprite JSON, atlas, Tiled bawaan ✅ |
| Physics | **Tanpa Arcade Physics**; swept/slope collision, Box2D, Box3D opsional (blog) ✅ | Arcade + Matter ✅ |
| Animation | `AnimDef` + verb `play`, detail ❓ | Spritesheet/atlas + `createFromAseprite` ✅ |
| Browser deployment | `build` → `dist/`; alur utama `publish` ke phaser.io; self-host itch.io/GitHub Pages tidak dinyatakan eksplisit ❓ | Build statis bebas di-host ✅ |
| Kepemilikan & lisensi | Engine & packs **PolyForm Shield 1.0.0** + izin membuat/menjual game; dilarang membuat produk/layanan pembuat game yang bersaing; lisensi platform dapat dicabut; kepemilikan asset AI ❓ | MIT, tanpa batasan ✅ |
| Ketergantungan cloud | Wajib akun phaser.io; pack Pro terkunci bila berhenti langganan; offline ❓ | Tidak ada ✅ |
| Dokumentasi | 26 modul / 206 export, ditulis untuk agent; kedalaman ❓ | Docs API, ribuan contoh, 29 SKILL.md resmi ✅ |
| Biaya | Desain pertama gratis, berikutnya credits; Pro $20/bln (8.000 credits); art/SFX/musik berbayar credits ✅ | Gratis ✅ |
| Claude Code | Kuat: `npx -y @phaser-ae/cli setup` memasang skill **global** di `~/.claude/skills/`, `CLAUDE.md`, perintah `play`/`look` untuk playtest ✅ (dokumentasi) | Repo lokal + skill resmi ✅ |
| Kematangan | CLI 0.x, ±1,5 bulan, engine tertutup tanpa metrik publik | Stabil, ±40,8k ★ ✅ |

**Verdict: tetap Phaser 4.2.1.** Alasan teknis: (1) Phaser AE bukan Phaser — API berbeda total, sehingga arsitektur §6 dan mapping Java→Phaser tidak berlaku; (2) tidak ada Arcade Physics dan tidak ada dukungan Aseprite JSON/Tiled yang terdokumentasi, padahal pipeline pixel art bergantung padanya; (3) engine proprietary + akun wajib = vendor lock-in, kurang bernilai untuk portofolio; (4) baru dan cepat berubah; (5) self-host belum terverifikasi.
**Yang diadopsi tanpa mengganti stack:** pola kerja AI-first-nya — `CLAUDE.md` level project, daftar perintah yang diizinkan, dan perintah playtest otomatis (`play`/`look`) yang ditiru dengan Playwright (skill `bd-testing-optimization`). **Jangan** menjalankan `@phaser-ae/cli setup` di mesin ini karena menulis skill ke folder global.

### A.2 Workflow pixel art gratis (Pixelorama)
Diverifikasi dengan membaca source Pixelorama **v1.2.4** (2026-11-03, MIT), Phaser **v4.2.1**, LibreSprite **v1.3** (GPL-2.0), dan free-tex-packer-core v0.5.0. **Belum ada perintah yang dijalankan** 🧪.

**CLI Pixelorama v1.2.4 ✅** (`src/Main.gd`): `Pixelorama.exe [opsi Godot] -- [opsi] <file.pxo>`; `--headless --quit` di **sebelum** `--` untuk jalan tanpa jendela. Opsi: `--export/-e`, `--spritesheet/-s`, `--output/-o <path>` (ekstensi menentukan format: png, gif, apng, **aseprite**, …), `--scale N` (nearest), `--frames/-f a-b` (1-based), `--direction/-d 0|1|2`, `--json`, `--split-layers`, `rel-dir=`. **Tidak ada** `--tag`, `--columns/--rows` di v1.2.4 (`--tag` baru ada di master, belum rilis). Layout sheet mengikuti `export_profile` di `.pxo`; default = **satu strip horizontal** (frame i di `x = i·w`) → deterministik.
```powershell
& "C:\Tools\Pixelorama\Pixelorama.exe" --headless --quit -- "[folder project]\art-source\neutrophil\edit\neutrophil.pxo" --spritesheet -o "[folder project]\art-source\neutrophil\export\neutrophil.png"
```
Format `.pxo` ✅ = ZIP berisi `data.json` (proyek), `preview.png`, data piksel mentah per layer/frame. Pixelorama **bisa impor** `.ase/.aseprite` (layer, tag, durasi, palet) dan **ekspor ke `.aseprite`**. Palet: impor `.gpl`, `.pal`, PNG, `lospec-palette://`.

**Kompatibilitas JSON dengan Phaser ✅ (dari source):**
| Field | Pixelorama `--json` | Aseprite / LibreSprite | Dibutuhkan `createFromAseprite` (Phaser 4.2.1) |
|---|---|---|---|
| `frames` | Array data proyek (cel, durasi pengali) | Hash/array dengan `frame{x,y,w,h}`, `duration` ms | Kunci `"0".."N"` dengan `frame{x,y,w,h}` |
| Durasi | pengali × fps | ms | ms |
| Tag | `tags[{name,from,to}]` **1-based**, tanpa arah | `meta.frameTags[{name,from,to,direction}]` 0-based | `meta.frameTags` 0-based; `reverse`/`pingpong` dikenali |
**Verdict: `--json` Pixelorama TIDAK kompatibel** (itu dump proyek, bukan data sheet) → butuh **konverter kecil** 📐 di `tools/`: baca `data.json` dari `.pxo` (zip) → untuk tiap frame i tulis `frames["i"] = {frame:{x:i·W, y:0, w:W, h:H}, duration: round(dur·1000/fps)}` → `meta.frameTags = {name, from-1, to-1, "forward"}`; tolak jika `export_profile` bukan strip horizontal default.

**Alternatif tanpa konverter:** Pixelorama `-o x.aseprite` → LibreSprite CLI (opsi Aseprite 1.1 masih lengkap ✅):
```powershell
& "C:\Tools\LibreSprite\libresprite.exe" --batch --sheet "…\export\neutrophil.png" --data "…\export\neutrophil.json" --format json-hash --list-tags --filename-format "{frame}" --sheet-pack --shape-padding 1 "…\edit\neutrophil.aseprite"
```
`--filename-format "{frame}"` **wajib** agar kunci frame cocok dengan Phaser. Jalur ini 🧪 (LibreSprite membaca `.aseprite` hasil Pixelorama belum terverifikasi) → dijadikan cadangan, konverter menjadi jalur utama.

**Packing atlas gabungan** (UI, pickup, VFX): free-tex-packer-core exporter `Phaser3` → `load.multiatlas` (disimpulkan dari source, 🧪). Opsi wajib: `allowRotation:false`, `scaleMethod:"NEAREST_NEIGHBOR"`, `padding:1`, `extrude:1`, `removeFileExtension:true`; **tanpa** `tinify`. Atlas gabungan kehilangan tag & durasi → animasi dari manifest sendiri (`anims.create`/`load.animation`). Karakter & boss tetap **satu sheet per entitas** via `load.aseprite`.

**Pipeline gratis final (Windows, tanpa membeli software) 📐:**
1. **Edit** di Pixelorama → simpan `.pxo` di `art-source/<id>/edit/` (tag idle/move/…, durasi per frame, palet Resurrect 64 diimpor). Jangan pakai Layer FX (FX tidak diterapkan saat `--headless`, issue #1679).
2. **Ekspor** strip PNG via CLI headless ke folder `export/` yang **dikosongkan dulu** (file output lama bisa ikut terbaca sebagai input); verifikasi file ada (exit code tidak andal ❓).
3. **Konversi** `.pxo` → JSON format Aseprite (`npm run asset:export`).
4. **QC** A.4 → preview → approval.
5. **Pack** (hanya atlas gabungan) dengan free-tex-packer-core; **optimasi** oxipng `-o max --strip safe`.
6. **Phaser**: `pixelArt: true`, `this.load.aseprite(key, png, json)` + `this.anims.createFromAseprite(key)` ✅ (ada di Phaser 4.2.1).
Output AI dari PixelLab (sheet+JSON atau `.aseprite`) masuk ke langkah 1 lewat impor, sehingga semua jalur bertemu di format `.pxo` → konverter yang sama.

**Otomasi editor:** MCP Pixelorama hanya komunitas (`abidoo22/Pixelorama-MCP`, MIT, 51★, butuh GUI terbuka; ekspor JSON-nya memakai kunci `"<nama>_<i>"` yang tidak cocok Phaser) → **tidak dipakai**; otomasi lewat CLI + konverter. Aseprite + `diivi/aseprite-mcp` tetap opsi berbayar bila pengguna kelak membelinya — konverter tidak diperlukan di jalur itu.

**Asumsi yang belum diuji ❓:** ekspor headless di Windows benar-benar menulis file & keluar bersih; output konsol tidak terlihat di PowerShell (tanpa console wrapper); path `-o` harus absolut; nama `--json` mengikuti nama proyek; blend mode non-normal saat headless; atlas free-tex-packer termuat di Phaser 4.2.1. Semua diuji pertama kali di Phase A (spike 1 hari) sebelum Phase C.

### A.3 Retro Diffusion vs PixelLab + fallback
Sumber dibaca (tanpa akun/uji coba): PixelLab OpenAPI `api.pixellab.ai/v2/openapi.json`, `api.pixellab.ai/mcp/docs`, ToS & FAQ PixelLab; README `Retro-Diffusion/api-examples` & `retro-diffusion-mcp`, halaman pricing RD. **Belum ada generasi yang diuji** — semua kualitas di bawah adalah klaim vendor 🧪.

| Aspek | Retro Diffusion (RD) | PixelLab (PL) |
|---|---|---|
| Jenis animasi ✅ | Advanced (wajib frame awal sendiri): walking, idle, jump, crouch, attack, destroy, custom_action, subtle_motion, rotate; prompt-only: battle_sprites, vfx, 8_dir_rotation, four_angle_walking (48 px), any/big_animation | Template skeleton (humanoid & 5 quadruped), mode custom **v3** (teks + frame awal), **pixminimax** (beta), **skeleton-v3** (rig custom 2–64 joint), animate_object, **interpolation-v2**, **edit-animation-v2**, vfx |
| Frame per klip ✅ | 4/6/8/10/12/16 | v3 4–16, pixminimax hingga 40, skeleton 3–15; interpolasi 14 frame (≤64 px) / 2 frame (>64 px) |
| Ukuran ✅ | Animasi 32–256 px (**16 px harus di-pad ke 32**) | Animasi ≤ 256², karakter 16–256 px |
| Animasikan sprite sendiri ✅ | Ya (Advanced wajib `input_image`) | Ya (`animate-with-text-v3`, `custom_start_frame`, `end_frame`, `reference_image`) |
| Konsistensi ✅ | Seed, ≤ 9 `reference_images`, `input_image`+strength, user style | `character_id` disimpan server & dipakai ulang, style reference, seed, `keep_first_frame`, **`drift_threshold`** (anti-flicker warna) |
| Palet ✅ | `input_palette` (gambar) | `target_palette` (hex) + `max_colors`, `force_colors` |
| Arah ✅ | Rotate 8 arah (sheet 3×3, tengah kosong) | 4/8 arah karakter, 1/8 arah objek, `generate-8-rotations-v3` dari frame apa pun |
| Non-humanoid ✅ | Advanced/custom menerima frame awal apa pun | Skeleton hanya humanoid/quadruped; **v3 tanpa referensi selalu menggambar humanoid** → untuk blob wajib `template_id='custom'` + frame awal |
| Output ✅ | GIF atau sheet PNG (URL berumur pendek), `fix_pixel_art` gratis | PNG per frame, ZIP+JSON, sheet+layout JSON, **file .aseprite**, GIF |
| Biaya | Bayar per pakai: animasi $0,07–0,25, edit $0,12; plan Starter $10/Creator $25/Studio $60; saldo gratis akun baru $0,50; `estimate_inference_cost` gratis; gagal di-refund ✅ | Langganan berbasis "generations"; kredit ±$0,008/gen (diturunkan dari OpenAPI ✅); tier $12/$24/$50 ❓; beli kredit tanpa langganan ❓ |
| Lisensi | Output milik pengguna, komersial OK (FAQ) ✅; ToS lengkap (larangan training) ❓ | Output milik pengguna, komersial OK, **dilarang untuk melatih model**, tanpa atribusi (ToS §1.3/3.3) ✅ |
| MCP / Claude Code | `claude mcp add --transport http retro-diffusion https://mcp.retrodiffusion.ai/mcp --header "Authorization: Bearer rdpk-…"` — ±20 tool ✅ (dokumen) 🧪 | `claude mcp add pixellab https://api.pixellab.ai/mcp -t http -H "Authorization: Bearer …"` atau plugin resmi `pixellab-code/pixellab-claude-plugin`; >120 tool (berpotensi boros konteks) ✅ (dokumen) 🧪 |
| Isu diketahui | README mengakui animasi lebih sering gagal/timeout; `rotate` sering `provider_busy` | Issue terbuka pixellab-mcp: #10 `tools/list` macet ±17,9 KB, #4 mode pro >84 px gagal diam-diam |

**Estimasi biaya produksi (📐 estimasi kasar, termasuk retry ±2,5×; tubuh sel 1 arah, mata 8 arah):**
| Paket asset | PixelLab | Retro Diffusion |
|---|---|---|
| Player 32 px, 7 animasi + mata 8 arah | ±35 gen (≈ $0,3) | ±$4 |
| 10 musuh × ±20 frame | ±100–330 gen | ±$15–25 |
| 4 boss 128 px × ±50 frame | ±300–400 gen | ±$10–18 |
| **Total** | **±450–750 gen ≈ $4–6 kredit** atau 1 bulan langganan terendah ❓ | **±$30–47** pay-as-you-go |

**Kecocokan per jenis asset (📐):**
| Asset | Pendekatan |
|---|---|
| Sel imun (player) | Base sprite AI → animasi PL v3/pixminimax dari frame awal + `target_palette` + `drift_threshold`; squash/stretch & hit-flash prosedural |
| Bakteri & virus 16–32 px | Sprite dasar AI; gerak **prosedural** (wobble, pulse, rotasi); AI hanya untuk 1–2 klip (death/spawn) pada ukuran ≥32 px |
| Cacing bersegmen | **Prosedural penuh** (kepala/badan/ekor terpisah, rantai segmen) |
| Boss 96–128 px | Pose kunci AI (PL v3 ≤16 frame/klip) + in-between manual; RD sebagai pembanding |
| Dr. Imun (humanoid) | PL `create_character` + template — kasus terkuat PL |
| Tileset organ | PL `create_topdown_tileset` atau RD tileset |
| VFX | Partikel Phaser utama; PL/RD vfx hanya untuk ledakan besar |

**Revisi rekomendasi:** **PixelLab menjadi generator utama** (sebelumnya RD) — alasan: biaya per frame jauh lebih rendah, kontrol animasi lebih lengkap (interpolasi, edit animasi, anti-flicker, palet hex), karakter tersimpan dan dipakai ulang, ekspor langsung ke sheet+JSON/.aseprite. **Retro Diffusion menjadi sekunder** (sprite dasar berkualitas, `fix_pixel_art`, pembanding saat PL gagal pada blob). Untuk musuh amorf dan cacing, keduanya **tidak diandalkan** untuk gerak — AI hanya untuk base sprite & pose kunci.
**Uji kecil wajib sebelum komitmen (Phase C, butuh persetujuan & akun pengguna):** ±$5 RD + trial PL; 1 neutrofil + 1 bakteri, masing-masing idle + death, dinilai dengan QC A.4.

**Fallback bila frame AI tidak konsisten (tangga berurutan, dengan plafon biaya maks 2 retry per klip dan ±15 gen PL / ±$1 RD per musuh):**
1. **Kunci identitas**: base sprite + palet hex + seed/`character_id` dipakai di semua panggilan.
2. **Pose kunci saja** (2–4 frame) lewat `end_frame`/interpolasi, sisanya:
3. **In-between manual** di Pixelorama (onion skin, palette lock).
4. **Sprite tunggal + transform layer**: pecah membran/sitoplasma/nukleus, buat frame dengan offset ±1 px, scale 1↔1,1, rotasi — di-bake lewat skrip.
5. **Prosedural di Phaser**: tween squash/stretch, `setTintFill` hit-flash, alpha/rotasi untuk spawn/death, partikel kematian, pupil 8 arah dari `atan2`, cacing sebagai rantai segmen.
6. **Jalur gratis**: ComfyUI lokal (SDXL + LoRA pixel art) hanya untuk sprite dasar ❓ (butuh GPU ≥8 GB ❓); atau gambar manual seluruhnya.
Setiap output — dari jalur mana pun — wajib lolos QC A.4 sebelum dipakai di game; itulah jaminan "bisa digunakan".

### A.4 Asset Quality Control 📐

**Siklus status asset** (disimpan di `docs/assets/status.json`, satu entri per asset; hanya status `approved` yang boleh diintegrasikan):
```
spec → generated (raw) → edited → validated (QC otomatis lulus) → previewed → approved (pengguna) → integrated
                    ↑__________ gagal QC / ditolak saat preview __________|
```
Perubahan pada sprite dasar (hash `base.png` berubah) otomatis mengembalikan semua animasi turunannya ke `edited`.

**Kontrak spesifikasi asset** (`docs/assets/specs/<id>.json`) — sumber tunggal yang dibaca semua skill & validator:
`id, kategori, frameSize, pivot, hitboxRadius, paletteSubset, maxColors, outline, animations[{tag, frames, durationsMs[], loop, direction}], directions, budgetKB`.

**Gerbang QC** (skrip di `tools/qc/`, dijalankan via `npm run asset:qc -- <id>`; ERROR memblokir, WARN wajib dikonfirmasi saat preview):
| # | Pemeriksaan | Aturan | Level |
|---|---|---|---|
| Q1 | Ukuran frame | Tepat sama dengan `frameSize`; semua frame seragam; sheet = kelipatan frame (grid) atau koordinat JSON konsisten; atlas ≤ 2048² | ERROR |
| Q2 | Transparansi | Alpha hanya 0 atau 255; latar 100% transparan; tidak ada piksel semi-transparan | ERROR |
| Q3 | Piksel liar | Komponen piksel terpisah dari tubuh utama ≤ 2 piksel (kecuali partikel/VFX) | WARN |
| Q4 | Grid piksel | Skala piksel terdeteksi = 1 (tidak ada "pixel palsu" 2×2/3×3 dari AI) | ERROR |
| Q5 | Palet | Semua warna opak ∈ `paletteSubset` (Resurrect 64 + netral); jumlah warna ≤ `maxColors` (16 untuk ≤32 px, 32 untuk boss) | ERROR |
| Q6 | Outline | ≥ 95% piksel tepi siluet memakai warna outline | WARN |
| Q7 | Margin | ≥ 1 piksel kosong di tepi frame (kecuali tile) | WARN |
| Q8 | Pivot & jitter | Pusat massa idle bergeser ≤ 1 px antar frame; animasi move ≤ 2 px (dash dikecualikan) | ERROR (idle) / WARN |
| Q9 | Konsistensi karakter | Luas siluet tiap frame ±15% dari frame idle referensi (kecuali death/spawn); histogram warna dekat referensi (deteksi drift AI) | WARN |
| Q10 | Tag & timing | Nama tag persis sesuai spec; rentang frame berurutan; durasi per frame = `durationsMs` | ERROR |
| Q11 | Looping | Tag `loop:true`: selisih piksel frame terakhir→pertama ≤ 1,5× rata-rata selisih antar frame berurutan; tag non-loop berakhir di frame bersih (death → kosong/tahan) | WARN |
| Q12 | Hitbox | Tubuh terlihat menutupi ≥ 80% lingkaran hitbox | WARN |
| Q13 | Keterbacaan | Kontras luminans siluet vs latar organ ≥ 3:1 | WARN |
| Q14 | Penamaan & ukuran file | `snake_case`, PNG lolos oxipng, ≤ `budgetKB` | ERROR |
| Q15 | Lisensi | Entri ledger lengkap (tool, paket, tanggal, lisensi output) | ERROR |
| QA1 | Audio SFX | −16 LUFS ±1, true peak ≤ −1 dBTP, tanpa clipping, hening awal ≤ 20 ms, OGG + M4A | ERROR |
| QA2 | Audio musik | Loop point mulus (tanpa klik), −16 LUFS ±1, panjang 60–180 s | ERROR/WARN |

**Tahap preview (wajib sebelum `approved`):**
1. **Lembar kontak statis** (`tools/qc/preview` → HTML lokal): semua frame per tag pada skala 1×/2×/4×, di atas latar transparan-kotak dan 3 latar organ, plus overlay pivot & hitbox, plus hasil QC.
2. **Pratinjau animasi**: GIF/APNG per tag dengan timing asli.
3. **Pratinjau in-engine**: scene `AssetPreview` (hanya build dev) memuat atlas lewat loader Phaser yang sama dengan game, memutar setiap tag, menampilkan hitbox — dibuka oleh skill QC via Playwright MCP dan di-screenshot.
4. Pengguna menyetujui/menolak per asset; keputusan dan catatan disimpan di `status.json`.

**Acceptance criteria per jenis asset:**
| Jenis | Kriteria lolos |
|---|---|
| Player (32²) | Q1–Q15 lulus; 7 tag (idle, move, dash, attack, hit, death, spawn) + layer mata 8 arah; siluet terbaca di 1× pada ketiga organ; disetujui pengguna di in-engine preview |
| Musuh kecil/sedang | Q1–Q15; tag idle, move, hit, death (+attack bila menyerang); kelompok warna faksi benar; dapat dibedakan dari musuh lain dalam 0,2 s (uji lembar kontak berdampingan) |
| Boss (96–128²) | Q1–Q15; tag per fase + transisi; telegraf serangan terlihat ≥ 0,5 s; ukuran file ≤ budget |
| Item / pickup | Q1, Q2, Q5, Q14, Q15; animasi bob/kilau loop mulus; bentuk unik per jenis |
| Proyektil | Q1, Q2, Q5; kontras ≥ 3:1 di semua organ; peluru musuh vs player beda warna & bentuk |
| Tileset | Tile 16² tanpa sambungan terlihat (uji 8×8 tile), aturan autotile lengkap, peta Tiled termuat di Phaser tanpa error |
| UI | 9-slice tidak pecah saat diregangkan; ikon terbaca di 1×; font berlisensi OFL/CC0 |
| VFX | Durasi ≤ 0,6 s (kecuali lingkungan); tidak ada kilatan > 3 kali/detik (keamanan fotosensitif); jumlah partikel dalam budget |
| SFX / musik | QA1/QA2; dinilai pengguna di build |
| Ilustrasi (portrait, key art) | Konsisten dengan character sheet; resolusi sesuai penggunaan; lisensi jelas |

### A.5 Revisi arsitektur skill 📐
Revisi atas §2: memisahkan **menghasilkan**, **mengedit**, **memvalidasi**, dan **mengintegrasikan** asset; skill peran (character, animation, environment, VFX, audio) menjadi **orkestrator** yang memanggil skill kemampuan melalui kontrak bersama.

**Kontrak bersama (bukan skill, tapi file di project):**
- `docs/assets/specs/<id>.json` (spesifikasi), `docs/assets/status.json` (siklus status), `docs/assets/ledger.json` (lisensi).
- Struktur folder asset: `art-source/<id>/{ref/, raw/, edit/, export/, preview/}` — `raw/` hanya ditulis skill generate, `edit/` hanya ditulis skill edit, `export/` hanya oleh export di skill edit, `preview/` hanya oleh skill QC.
- Skrip deterministik di `tools/` (bisa dipakai skill **dan** CI): `asset:qc`, `asset:preview`, `asset:export`, `asset:pack`, `doctor` (cek ketersediaan CLI). Skill memanggil skrip ini, tidak menduplikasinya.

**Daftar skill revisi (12):**
| Lapisan | Skill | Tanggung jawab | Boleh menulis ke | Tools (CLI/MCP) |
|---|---|---|---|---|
| Peran / orkestrator | **bd-game-design** | GDD, data JSON, **spesifikasi asset** | `docs/`, `src/data/`, `docs/assets/specs/` | node (validasi skema, balancing) |
| | **bd-pixel-character** | Desain karakter: brief, character sheet, base sprite (idle frame 0) sampai `approved` | `art-source/<id>/ref/` + memanggil skill kemampuan | — (orkestrasi) |
| | **bd-sprite-animation** | Semua animasi dari base yang sudah `approved` | idem | — (orkestrasi) |
| | **bd-environment-art** | Tileset, prop, latar, peta Tiled | idem + `maps/` | Tiled JSON |
| | **bd-vfx** | Preset partikel/Filters + sprite VFX | `src/vfx/` + orkestrasi asset | Phaser |
| | **bd-audio** | Preset SFX, musik, mixing | `art-source/audio/` | rfxgen, jsfxr, ffmpeg (+ElevenLabs MCP opsional) |
| Kemampuan asset | **bd-asset-generate** | Generate draf AI dengan gerbang biaya | `raw/` saja | Retro Diffusion MCP / PixelLab MCP / ComfyUI MCP (opsional) |
| | **bd-asset-edit** | Snap grid, remap palet, outline, normalisasi pivot, susun frame, tag, ekspor sheet+JSON | `edit/`, `export/` | proper-pixel-art, ImageMagick, Pixelorama CLI (atau Aseprite CLI / aseprite-mcp bila ada), konverter JSON |
| | **bd-asset-qc** | Validasi Q1–Q15/QA, preview, mencatat keputusan pengguna — **tidak pernah mengubah asset** | `preview/`, `status.json` | `tools/qc`, Playwright MCP (in-engine preview), ffprobe/ffmpeg loudnorm |
| | **bd-asset-integration** | Hanya asset `approved`: pack atlas, oxipng, asset pack JSON, `AssetKeys.ts`, CREDITS | `public/assets/`, `src/assets/` | free-tex-packer-core, oxipng |
| Engineering | **bd-phaser-dev** | Kode game | `src/`, `tests/` | npm, tsc, vitest (+ skill resmi Phaser) |
| | **bd-testing-optimization** | QA build, performa, regresi | laporan di `docs/qa/` | Playwright (+MCP), vitest |

**Kerja sama bd-pixel-character ↔ bd-sprite-animation (handoff):**
1. `bd-pixel-character` menyelesaikan `base.png` + `character-sheet.png` → QC → preview → pengguna `approved`; hash base dicatat di `status.json`.
2. `bd-sprite-animation` menolak mulai jika base belum `approved` atau hash berubah.
3. Setiap tag dibuat dengan base sebagai referensi tunggal (image-to-animation pada generator, atau key pose manual), lalu diproses lewat edit → QC (Q9 membandingkan terhadap base) → preview.
4. Konflik desain (mis. animasi butuh perubahan bentuk) dikembalikan ke `bd-pixel-character`; base baru membuat semua animasi kembali `edited`.

**Eksekusi tool:**
- Setiap skill memulai dengan **preflight**: `npm run doctor` (CLI terpasang & versinya) dan cek apakah tool MCP yang dibutuhkan tersedia di sesi. Jika tidak ada, skill memakai jalur fallback yang terdokumentasi (A.2/A.3), bukan berhenti diam-diam.
- MCP didaftarkan di `.mcp.json` project (tanpa secret; kunci API lewat variabel lingkungan pengguna). CLI dipanggil lewat skrip npm agar hasilnya deterministik dan bisa diuji ulang.
- Pembatasan tool per skill lewat frontmatter `allowed-tools` ❓ (dukungan field ini di Claude Code diverifikasi saat skill dibuat).

**Urutan pembuatan (revisi §2.5):** Phase A: bd-phaser-dev, bd-game-design, bd-testing-optimization, bd-asset-qc (kerangka) · Phase C: bd-asset-edit, bd-asset-qc lengkap, bd-asset-generate, bd-pixel-character, bd-sprite-animation, bd-environment-art, bd-asset-integration · Phase D: bd-vfx · Phase F: bd-audio.

### A.6 Audit konsistensi dokumen
Seluruh dokumen diperiksa ulang. Koreksi yang **sudah diterapkan di bagian asal** ditandai ✎.

**Koreksi faktual & keputusan:**
| Lokasi | Sebelumnya | Sekarang | Dasar |
|---|---|---|---|
| §1.B Pixelorama ✎ | JSON ke loader Aseprite ⚠ | Tidak kompatibel; butuh konverter | Source v1.2.4 & Phaser 4.2.1 (A.2) |
| §1.B rekomendasi ✎, TDR-12 ✎ | Retro Diffusion utama | **PixelLab utama**, RD sekunder | OpenAPI/pricing (A.3) |
| TDR-11 ✎, §2.4 ✎, §2.6 ✎ | Aseprite disarankan | **Pixelorama utama (gratis)**, Aseprite opsional | Permintaan workflow gratis + A.2 |
| §2.3 ✎ | 9 skill | 12 skill berlapis (A.5) | Permintaan pemisahan tanggung jawab |
| §4.6 ✎ | Pipeline berbasis Aseprite + RD | Pipeline A.2 + A.3 | — |
| §1.B harga RD | "$0,05–0,25/generasi" | + plan Starter $10/Creator $25/Studio $60, saldo awal $0,50 ✅ | Halaman pricing RD |

**Status klaim biaya:**
| Klaim | Status |
|---|---|
| Phaser, Vite, TS, Vitest, Playwright, idb-keyval, oxipng, free-tex-packer, Pixelorama, LibreSprite, rfxgen, BeepBox = gratis | ✅ (lisensi repo) |
| RD: animasi $0,07–0,25, plan $10/$25/$60, saldo awal $0,50 | ✅ halaman resmi |
| PixelLab: ±$0,008/gen | ✅ diturunkan dari OpenAPI; tier $12/$24/$50 ❓ (pihak ketiga); kredit tanpa langganan ❓ |
| Estimasi total produksi asset (A.3) | 📐 perhitungan kasar, belum diuji |
| Aseprite ±$20 | ❓ (harga tidak tampil di halaman resmi) |
| Spine Essential $69 / Pro $379, Rive Cadet $9, ElevenLabs Starter $6, TexturePacker $49,99 | ✅ halaman resmi (menurut riset) |
| Phaser AE Pro $20/bln (8.000 credits) | ✅ halaman pricing |

**Status lisensi:**
| Item | Status |
|---|---|
| Phaser (MIT), Pixelorama (MIT), LibreSprite (GPL-2.0, alat saja — output bebas), free-tex-packer-core (MIT), oxipng (MIT), Playwright (Apache-2.0), idb-keyval (Apache-2.0 dari file LICENCE) | ✅ |
| Output PixelLab: komersial OK, dilarang melatih model | ✅ ToS |
| Output RD: komersial OK | ✅ FAQ; ToS lengkap ❓ |
| Aseprite EULA (aset buatan bebas dijual) | ✅ EULA dibaca |
| Palet Resurrect 64 — ketentuan pemakaian | ❓ cek di Phase C |
| Tiled (editor) | ❓; file peta milik pengguna |
| `phaserjs/examples`, `Yakoub-ai/phaser4-gamedev`, `OpenBone` tanpa file lisensi | ✅ (karena itu tidak dipakai sebagai kode) |
| Phaser AE engine: PolyForm Shield | ✅ (karena itu tidak dipilih) |

**Status klaim integrasi (semua 🧪 kecuali disebut lain — dibaca dari dokumentasi, belum dijalankan di mesin ini):**
- PixelLab MCP / plugin, Retro Diffusion MCP, Playwright MCP, ElevenLabs hosted MCP, Rigby2D MCP, Rive MCP — perintah `claude mcp add` dari dokumen resmi 🧪.
- `this.load.aseprite` + `createFromAseprite` ada di Phaser 4.2.1 ✅ (source dibaca dua kali); format JSON yang dibutuhkan ✅.
- Filters Phaser 4 (Glow, Blocky, GradientMap, Quantize, …) ✅ (migration guide/source).
- Pixelorama CLI headless di Windows ❓; konverter `.pxo` → JSON 📐.
- free-tex-packer `Phaser3` → `load.multiatlas` di Phaser 4.2.1 🧪 (disimpulkan dari source).
- Skill resmi `phaserjs/phaser/skills/` (29 file) ✅ ada; kualitasnya 🧪.
- `game.loop.actualFps` di Phaser 4 ❓; `setPan` tidak bekerja di iOS Safari 🧪.
- Frontmatter `allowed-tools` pada skill ❓; import `phaser4-rex-plugins` ❓.

**Asumsi desain yang belum diuji (📐):** semua angka balancing §3.4/§3.15, target 60 FPS & unduhan < 10 MB, ukuran sprite & frame count §4.4, ambang QC A.4 (±15% siluet, 3:1 kontras, −16 LUFS), estimasi kompleksitas roadmap, klaim bahwa scaling 640×360 menyelesaikan masalah DPI 125%, dan kecocokan generator AI untuk makhluk amorf 32 px.

**Dependensi final (revisi §2.4):** wajib gratis — Node.js, Pixelorama, ImageMagick, oxipng, `uv` (proper-pixel-art), ffmpeg, rfxgen, Playwright; opsional gratis — LibreSprite, Tiled, BeepBox/FamiStudio, ComfyUI (butuh GPU ❓); opsional berbayar (butuh persetujuan & akun pengguna) — PixelLab, Retro Diffusion, Aseprite, ElevenLabs.
