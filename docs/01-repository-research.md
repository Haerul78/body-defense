# Body Defense — 1. GitHub Repository Research

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.

Diverifikasi 2026-12-01 lewat `gh api` (stars, push terakhir, lisensi), npm registry, dan halaman resmi.
"Claude ✔" = dokumentasi resmi tool menulis cara memasang di Claude Code (belum diuji jalan). "MCP generik" = server MCP
standar, README tidak menyebut Claude Code. "Tidak ada" = dipakai sebagai library/alat biasa. ⚠ = belum terverifikasi.

### 1.0 Temuan yang mengubah rencana
1. **Phaser 4 sudah stabil** — terbaru **v4.2.1 (2026-07-09)**, npm `latest`. Phaser 3 berhenti di 3.90 (2025-05). Pakai Phaser 4.
2. Phaser 4 **menghapus Pipeline/preFX/postFX**, diganti **Filters** (`obj.filters.internal/external`) — tutorial VFX Phaser 3 tidak berlaku langsung.
3. Repo Phaser memuat **29 SKILL.md resmi** (`phaserjs/phaser/skills/`: `physics-arcade`, `particles`, `filters-and-postfx`, `v3-to-v4-migration`, …) — dipakai sebagai fondasi skill kita, bukan ditulis ulang.
4. **Template resmi `template-vite-ts` masih mem-pin Phaser 4.0.0** → perlu dinaikkan ke 4.2.1 saat scaffold.
5. **Rigby2D** dan **OpenBone** memang ada, keduanya baru (Okt 2026). Rigby2D layak dipantau; OpenBone tidak layak produksi (tanpa lisensi).
6. **Skeletal/vektor tidak diperlukan** untuk sprite gameplay 16–32 px (diperkuat — lihat 1.C).
7. Generator pixel art AI dengan MCP resmi tersedia (**Retro Diffusion**, **PixelLab**), tapi berbayar → wajib gerbang biaya & persetujuan.
8. **Udio tidak bisa dipakai** (unduhan dimatikan); **Suno & ElevenLabs gratis = non-komersial**.

### 1.A Phaser game development
| Repo | Fungsi | ★ | Aktivitas | Lisensi | Integrasi Phaser | Claude | Tipe | Biaya | Kelebihan / kekurangan |
|---|---|---|---|---|---|---|---|---|---|
| [phaserjs/phaser](https://github.com/phaserjs/phaser) | Engine, Arcade Physics, partikel, Filters, loader Aseprite & Tiled | 40.825 | push 2026-08-21, v4.2.1 | MIT | `npm i phaser@4.2.1` | ✔ folder `skills/` resmi | npm + skills | Gratis | Matang, loader Aseprite bawaan / API VFX v4 baru, tutorial lama usang |
| [phaserjs/template-vite-ts](https://github.com/phaserjs/template-vite-ts) | Template resmi Vite+TS | 198 | 2026-04-21 | MIT | Basis scaffold | Tidak ada | template | Gratis | Resmi / pin versi lama (4.0.0, Vite 6) |
| [phaserjs/create-game](https://github.com/phaserjs/create-game) | CLI `npm create @phaserjs/game` | 73 | 2026-04-21 | MIT (package.json) | Scaffold | Tidak ada | CLI | Gratis | Cepat / sama dengan template |
| [phaserjs/examples](https://github.com/phaserjs/examples) | Ribuan contoh | 1.671 | 2026-10-26 | **tanpa lisensi** | Referensi saja | Tidak ada | referensi | Gratis | Lengkap / jangan salin kode/aset |
| [phaserjs/phaser-game-agent](https://github.com/phaserjs/phaser-game-agent) | MCP resmi Phaser (workspace cloud) | 10 | 2026-07-01 | MIT (CLI) | Game dibangun di cloud Phaser | ✔ HTTP MCP | MCP + CLI | **Kredit berbayar** ⚠ harga | Resmi / bukan repo lokal kita → **tidak dipakai** |
| [phaserjs/editor-mcp-server](https://github.com/phaserjs/editor-mcp-server) | MCP Phaser Editor v5 | 36 | 2025-09-19 | ISC | Butuh Phaser Editor (komersial) | MCP generik (README: Claude Desktop) | MCP | Editor berbayar ⚠ | Tidak relevan untuk alur kode murni |
| [Yakoub-ai/phaser4-gamedev](https://github.com/Yakoub-ai/phaser4-gamedev) | Plugin Claude Code: 26 skill, 5 agent, playtest headless | 32 | 2026-11-21 | **tanpa file LICENSE** (plugin.json: MIT) | Referensi workflow | ✔ plugin Claude Code | plugin | Gratis | Lengkap / pihak ketiga, muda, lisensi ambigu → **referensi saja** |
| [digitsensitive/phaser3-typescript](https://github.com/digitsensitive/phaser3-typescript) | Contoh `tank` & `space-shooter` TS | 1.031 | 2026-05-28 | MIT | Pola gameplay | Tidak ada | referensi | Gratis | Pola jelas / Phaser 3 |
| [FireTable/the-11th-forest](https://github.com/FireTable/the-11th-forest) | Top-down pixel shooter Phaser 4 + Vite + TS | 4 | 2026-10-14 | MIT | Contoh struktur v4 | Tidak ada | referensi | Gratis | v4 nyata / prototipe riset |
| [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS) | ECS data-oriented | 1.546 | 2026-08-24 | MPL-2.0 | Sistem di `update()` | Tidak ada | npm | Gratis | Tercepat / API SoA kurang ergonomis |
| [hmans/miniplex](https://github.com/hmans/miniplex) | ECS berbasis objek, query bertipe | 1.070 | 2026-04-05 | MIT | idem | Tidak ada | npm | Gratis | Ergonomis / aktivitas melambat |
| [rexrainbow/phaser3-rex-notes](https://github.com/rexrainbow/phaser3-rex-notes) | rexUI + plugin + filter shader | 1.332 | 2026-11-27 | MIT | npm `phaser4-rex-plugins` 4.2.0 | Tidak ada | npm | Gratis | UI lengkap / bundle besar, import v4 ⚠ |
| [jakearchibald/idb-keyval](https://github.com/jakearchibald/idb-keyval) | Key-value IndexedDB mini | 3.263 | 2026-07-08 | Apache-2.0 | `SaveManager` | Tidak ada | npm | Gratis | Kecil, async / — |
| [localForage](https://github.com/localForage/localForage) | Wrapper storage | 25.799 | rilis 2021 | Apache-2.0 | — | Tidak ada | npm | Gratis | **Pemeliharaan minim → tidak dipakai** |
| [pmndrs/zustand](https://github.com/pmndrs/zustand) | Store state (`zustand/vanilla`) | 59.095 | 2026-11-30 | MIT | Store meta-progres | Tidak ada | npm | Gratis | Opsional; EventEmitter Phaser cukup untuk MVP |
| [mapeditor/tiled](https://github.com/mapeditor/tiled) | Editor level | 13.106 | 2026-11-23 | editor: lainnya ⚠; peta bebas | `load.tilemapTiledJSON` bawaan | Tidak ada | GUI + JSON | Gratis | Loader bawaan / — |
| [deepnight/ldtk](https://github.com/deepnight/ldtk) | Editor level modern | 5.041 | 2026-11-24 | MIT | Tidak ada loader Phaser terawat | Tidak ada | GUI + JSON | Gratis | **Tidak dipakai** (perlu parser sendiri) |
| [vitest-dev/vitest](https://github.com/vitest-dev/vitest) | Unit test | 17.567 | 2026-11-30 | MIT | Logika murni `src/core` | Tidak ada | npm | Gratis | Dipakai repo Phaser sendiri |
| [microsoft/playwright](https://github.com/microsoft/playwright) | E2E browser | 101.463 | 2026-12-01 | Apache-2.0 | Smoke test build | lihat bawah | npm | Gratis | — |
| [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) | MCP kendali browser | 40.371 | 2026-11-30 | Apache-2.0 | Playtest & screenshot oleh Claude | ✔ `claude mcp add playwright npx @playwright/mcp@latest` | MCP | Gratis | Kunci untuk skill testing |

**Rekomendasi 1.A:** Phaser 4.2.1 + `template-vite-ts` (di-upgrade) + Arcade Physics + Group pooling (tanpa library) + loader Aseprite/Tiled bawaan + **skill resmi Phaser** + idb-keyval + Vitest + Playwright (+MCP). ECS tidak dipakai (miniplex bila kelak perlu). rexUI opsional.

### 1.B Karakter 2D & pixel art
| Tool / Repo | Fungsi | ★ | Aktivitas | Lisensi | Integrasi Phaser | Claude | Tipe | Biaya | Kelebihan / kekurangan |
|---|---|---|---|---|---|---|---|---|---|
| **Retro Diffusion** — [retro-diffusion-mcp](https://github.com/Retro-Diffusion/retro-diffusion-mcp) | Pixel art grid-akurat, 90+ style, animasi walk/idle/attack, rotasi 8 arah, palette converter, downscale | 9 (MCP) | 2026-09-02 | MIT (MCP); output milik pengguna, komersial OK | Sheet PNG → Aseprite → JSON | ✔ `claude mcp add --transport http retro-diffusion https://mcp.retrodiffusion.ai/mcp` | MCP + API | **$0,05–0,25/generasi**, top-up $5, ada estimasi biaya gratis | Bayar per pakai, tool cleanup / maks 256 px |
| **PixelLab** — [pixellab.ai/mcp](https://www.pixellab.ai/mcp) | Karakter 4/8 arah (humanoid/berkaki empat), `animate_character`, tileset Wang, UI | 51 (repo panduan) | 2025-08 (server hosted aktif) | repo tanpa lisensi; output komersial OK, dilarang untuk melatih model | idem | ✔ `claude mcp add pixellab https://api.pixellab.ai/mcp -t http -H "Authorization: Bearer …"` | MCP + API + SDK + ekstensi Aseprite | Langganan ±$12–50/bln ⚠ | Terbaik untuk humanoid 8 arah / kurang cocok untuk sel amorf |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) + [comfy-mcp](https://github.com/Comfy-Org/comfy-mcp) / [artokun/comfyui-mcp](https://github.com/artokun/comfyui-mcp) | SD lokal, IP-Adapter/ControlNet/LoRA | 149k / 385 / 971 | 2026-12-01 | GPL-3.0 / AGPL-3.0 / MIT | Perlu cleanup | ✔ (keduanya mendokumentasikan Claude Code) | MCP + GUI | Gratis, **butuh GPU** | Kontrol penuh / kurva belajar tinggi |
| [nerijs/pixel-art-xl](https://huggingface.co/nerijs/pixel-art-xl) | LoRA SDXL pixel art | 671 like | 2023-11 | OpenRAIL-M | Perlu snap grid | via ComfyUI | model | Gratis | Pixel "palsu" |
| [LPC Spritesheet Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator) | Karakter modular 4 arah siap pakai | 2.199 | 2026-11-20 | GPL-3.0 + aset CC-BY-SA | `load.spritesheet` | Tidak ada | GUI web | Gratis | **Placeholder saja** (atribusi, share-alike, gaya manusia) |
| [aseprite/aseprite](https://github.com/aseprite/aseprite) | Editor + **CLI ekspor sheet** | 41.273 | 2026-11-20, v1.3.18.6 | EULA source-available (compile untuk pribadi boleh; aset buatan bebas dijual) | `load.aseprite` + `createFromAseprite` **native** | via aseprite-mcp | GUI + CLI | ±$20 ⚠ atau compile sendiri | Standar industri / binary berbayar |
| [Orama-Interactive/Pixelorama](https://github.com/Orama-Interactive/Pixelorama) | Editor gratis dengan CLI headless (`--spritesheet -o`, ekspor `.aseprite`) | 11.266 | 2026-11-30, v1.2.4 | MIT | ✎ `--json` **tidak kompatibel** dengan loader Aseprite → konverter (A.2) | MCP komunitas saja (tidak dipakai) | GUI + CLI | Gratis | ✎ **Editor utama** (A.2) |
| [LibreSprite](https://github.com/LibreSprite/LibreSprite) | Fork Aseprite 1.1 GPL | 8.903 | 2026-11-21 | GPL-2.0 | JSON kemungkinan kompatibel ⚠ | MCP generik ([libresprite-mcp](https://github.com/Snehil-Shah/libresprite-mcp), 52★, terbatas) | GUI | Gratis | Akrab bagi pengguna Aseprite / fitur tertinggal |
| [piskelapp/piskel](https://github.com/piskelapp/piskel) | Editor web | 13.034 | rilis 2018 | Apache-2.0 | PNG sheet | ⚠ piskel-mcp-server (19★) | GUI web | Gratis | Mudah / tanpa CLI, rilis lama |
| [diivi/aseprite-mcp](https://github.com/diivi/aseprite-mcp) | MCP 123 tool: layer, animasi, palet, outline, ekspor, Lua | 1.085 | 2026-11-29 | MIT | Kendali Aseprite dari Claude | MCP generik | MCP (Python) | Gratis (butuh Aseprite) | Terlengkap / menggambar dari nol via LLM lambat → untuk **cleanup, tag, ekspor** |
| [KennethJAllen/proper-pixel-art](https://github.com/KennethJAllen/proper-pixel-art) | Snap gambar AI ke grid 1:1 | 616 | 2026-11-23 | MIT | Pipeline cleanup | Tidak ada | CLI (`uvx`) | Gratis | — |
| [jenissimo/unfake.js](https://github.com/jenissimo/unfake.js) | Cleanup pixel AI (skala, grid, kuantisasi) | 1.002 | 2026-09-29 | MIT | Skrip Node di `tools/` | Tidak ada | library JS | Gratis | Satu stack dengan TS |
| [KohakuBlueleaf/PixelOE](https://github.com/KohakuBlueleaf/PixelOE) | Downscale mempertahankan detail | 611 | 2026-09-29 | Apache-2.0 | idem | Tidak ada | CLI | Gratis | — |
| [ImageMagick](https://github.com/ImageMagick/ImageMagick) | `-filter point`, `-remap palette.png +dither` | 17.978 | 2026-12-01 | ImageMagick License | Kunci palet | Tidak ada | CLI | Gratis | — |
| [shssoichiro/oxipng](https://github.com/shssoichiro/oxipng) | Optimasi PNG lossless | 4.347 | 2026-11-13 | MIT | Langkah akhir build asset | Tidak ada | CLI | Gratis | Aman untuk palet terkunci (pngquant **dihindari**) |
| [odrick/free-tex-packer-core](https://github.com/odrick/free-tex-packer-core) | Atlas packer, exporter Phaser3 | 151 | 2026-11-24 | MIT | `load.atlas/multiatlas` | Tidak ada | npm/CLI | Gratis | Pengganti TexturePacker ($49,99; versi gratis non-komersial) |
| [hzwer/Practical-RIFE](https://github.com/hzwer/Practical-RIFE), [ToonCrafter](https://github.com/ToonCrafter/ToonCrafter) | Interpolasi frame | 1.058 / 6.078 | 2026-08 / 2025-03 | MIT / Apache-2.0 | — | Tidak ada | Python, GPU | Gratis | **Merusak grid & palet** → hanya untuk VFX organik + cleanup |
| Palet [Resurrect 64](https://lospec.com/palette-list/resurrect-64) (Lospec) | 64 warna, ramp merah/pink/teal | 373k unduhan | — | ⚠ ketentuan palet | `-remap` + validator | — | file | Gratis | Cocok darah/jaringan/cairan |

**Rekomendasi 1.B** ✎ *direvisi di A.0–A.3: generator utama PixelLab, editor utama Pixelorama + konverter; teks asli di bawah dipertahankan sebagai riwayat.* — Generator utama **Retro Diffusion MCP** (bayar per pakai, cocok sel/patogen amorf, ada estimasi biaya); **PixelLab** hanya bila butuh karakter humanoid 8 arah (mis. Dr. Imun versi in-game). Editor **Aseprite** (beli ±$20 atau compile pribadi) + **aseprite-mcp** untuk cleanup/tag/ekspor; alternatif gratis **Pixelorama**. Cleanup: proper-pixel-art/unfake.js → ImageMagick `-remap` Resurrect 64 → oxipng. Packing: Aseprite CLI (karakter) + free-tex-packer-core (UI/pickup/VFX). Fallback gratis total: ComfyUI + comfy-mcp (jika ada GPU) atau menggambar manual.

### 1.C Animasi 2D lanjutan
| Tool | Fungsi | ★ | Aktivitas | Lisensi | Integrasi Phaser | Claude | Tipe | Biaya | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| [Rigby2D](https://github.com/jaisurya-dev-art/rigby2d) | Skeletal: AutoRig dari PSD/SVG/**Aseprite**, mesh, IK, physics, lip-sync, CLI | 420 | v0.6.2 2026-11-30 (**beta**, repo Okt 2026) | MIT / Apache-2.0 | **Runtime Phaser 3.60+/4 resmi** (`this.load.rigby`) | ✔ MCP bawaan (`claude mcp add rigby2d …`) | GUI + CLI + MCP + SDK | Gratis | **Opsional** — boss besar, menu, cutscene; tunggu stabil |
| [Spine runtimes](https://github.com/EsotericSoftware/spine-runtimes) | Standar industri skeletal + mesh + IK | 5.390 | 2026-12-01 | Spine Runtimes License (butuh lisensi editor) | `@esotericsoftware/spine-phaser-v4` (≥4.2.1) | MCP komunitas saja ⚠ | GUI + CLI + SDK | Essential $69 (tanpa mesh), Pro $379 | **Opsional** — hanya bila butuh pipeline teruji |
| [OpenBone](https://github.com/Samlinb/openbone) | Editor mirip Spine (Java/libGDX) | 2 | v0.1.3 2026-11-14 | **tanpa lisensi** | Ekspor format Spine → tetap butuh runtime Spine | MCP disebut di README, tanpa instruksi Claude | GUI + MCP | Gratis | **Tidak perlu** (risiko hukum & maintenance) |
| [Rive](https://github.com/rive-app/rive-wasm) | Vektor + bone + state machine interaktif | 1.046 | 2026-12-01 | Runtime MIT | **Tidak ada plugin Phaser terawat**; hanya DOM overlay | ✔ MCP di editor desktop (`claude mcp add --transport http rive http://127.0.0.1:9791/mcp`) | GUI + MCP + CLI | Free = splash Rive; Cadet $9/seat/bln | **Opsional** — menu interaktif saja; tidak disarankan |
| [DragonBones](https://github.com/DragonBones/DragonBonesJS) | Skeletal gratis | 866 | runtime Phaser hanya 2.x/3.x | MIT | Usang | Tidak ada | GUI + SDK | Gratis | **Tidak perlu** |
| [Creature WebGL](https://github.com/kestrelm/Creature_WebGL), Spriter Pro | Skeletal + prosedural / cutout | 186 / closed | 2022 / stagnan | Apache-2.0 / proprietary | Era Phaser 2–3 | Tidak ada | GUI | Berbayar | **Tidak perlu** |
| Blender + [blender-mcp](https://github.com/ahujasid/blender-mcp) / MCP resmi Blender Lab ⚠ | Render 3D ortografis 8 arah → pixel | 36.5k | aktif | GPL-3.0 | PNG atlas | MCP (komunitas aktif; resmi ⚠) | MCP + CLI | Gratis | **Opsional** — boss 8 arah |
| Inkscape + [inkscape_mcp](https://github.com/aravindev/inkscape_mcp) | Vektor key art, logo, sumber AutoRig | 112 | 2026-11-30 | GPL / MIT | `inkscape --export-type=png` | MCP generik ⚠ | GUI + CLI + MCP | Gratis | **Opsional** — key art & logo |
| Phaser Tweens / Mesh / `Graphics` (bawaan) | Squash/stretch, wobble membran, hit-flash, deformasi vertex | — | v4.2.1 | MIT | Native | lewat kode | SDK | Gratis | **Disarankan** |
| Matter.js `softBody` / verlet buatan sendiri | Blob jeli (amuba, boss koloni) | 18.7k | 2026-09 | MIT | `this.matter.add.softBody` | lewat kode | SDK | Gratis | **Opsional** (boss) |

**Kesimpulan 1.C:** skeletal, IK, mesh, dan facial animation **tidak diperlukan** untuk gameplay — pada 16–32 px rig merusak kejelasan pixel. Utama: frame-by-frame + lapisan **animasi prosedural** (tween, Mesh, flash). Rigby2D adalah kandidat pertama bila kelak ada boss besar/cutscene (gratis, runtime Phaser, MCP); Spine sebagai cadangan berbayar.

### 1.D Visual effects
| Sumber | Fungsi | ★ | Aktivitas | Lisensi | Integrasi | Claude | Biaya | Catatan |
|---|---|---|---|---|---|---|---|---|
| Phaser 4 bawaan | Partikel, Filters: Glow, Bloom, Blur, Shadow, Vignette, Pixelate, **Blocky**, **GradientMap** (palette swap), **Quantize**, Displacement; kamera shake/flash | 40.8k | v4.2.1 | MIT | Native | skill resmi `particles`, `filters-and-postfx` | Gratis | Semua kebutuhan VFX inti tercakup |
| rex filters (`phaser4-rex-plugins`) | Barrel, color-replace, dll. | 1.332 | 2026-11-27 | MIT | npm | Tidak ada | Gratis | Tambahan seperlunya |
| [RetroVX/phaser3-juice-plugin](https://github.com/RetroVX/phaser3-juice-plugin) | Shake/flash/pulse | 31 | **2020** | MIT | Phaser 3 | Tidak ada | Gratis | Referensi ide → buat modul `Juice` sendiri |
| Kenney Particle Pack | 80 tekstur partikel | — | ⚠ | **CC0** | Downscale/gambar ulang | Tidak ada | Gratis | Bukan pixel art |
Tidak ditemukan koleksi shader Phaser aktif yang layak; cuaca/lingkungan (arus darah, napas, gelembung asam) dibuat dari emitter partikel + Displacement filter.

### 1.E Audio
| Tool | Fungsi | ★ | Aktivitas | Lisensi | Integrasi | Claude | Tipe | Biaya / hak output | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| Phaser Sound Manager | WebAudio, audio sprite, `setPan`, spatial (PannerNode), unlock mobile | — | v4.2.1 | MIT | Native | lewat kode | SDK | Gratis | **Wajib** |
| [raysan5/rfxgen](https://github.com/raysan5/rfxgen) | sfxr dengan **CLI** batch (`rfxgen -i x.rfx -o x.wav`) | 529 | 2026-11-11 | Zlib | WAV/OGG → `load.audio` | lewat Bash | CLI + GUI | Gratis | **Disarankan** |
| [chr15m/jsfxr](https://github.com/chr15m/jsfxr) | sfxr JS, preset JSON | 481 | 2026-05 | Unlicense | Skrip Node atau runtime | lewat kode | npm + web | Gratis | **Disarankan** |
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) | SFX prosedural <1 KB | 818 | 2026-11 | MIT | Runtime | lewat kode | npm | Gratis | Opsional (variasi) |
| [increpare/bfxr2](https://github.com/increpare/bfxr2), ChipTone | Generator SFX GUI | 362 / closed | 2026-11 / 2021 | MIT / **output CC0** | WAV | Tidak ada | GUI | Gratis | Opsional |
| [johnnesky/beepbox](https://github.com/johnnesky/beepbox) / [JummBox](https://github.com/jummbus/jummbox) / [UltraBox](https://github.com/ultraabox/ultrabox_typescript) | Tracker chiptune browser | 1.234 / 194 / 86 | 2026-08 / 2025-09 / 2026-12 | MIT | Ekspor WAV/MP3 → OGG | Tidak ada | GUI web | Gratis | **Disarankan** (pilih satu) |
| [BleuBleu/FamiStudio](https://github.com/BleuBleu/FamiStudio) | Tracker gaya NES | 1.980 | 2026-11 | MIT | WAV/OGG | Tidak ada | GUI (+CLI ⚠) | Gratis | Alternatif BGM |
| [LMMS](https://github.com/LMMS/lmms), [Bosca Ceoil Blue](https://github.com/YuriSizov/boscaceoil-blue) | DAW / pembuat musik sederhana | 10.754 / 845 | 2026-11 / 2025-04 | GPL-2.0 / MIT | OGG/WAV | Tidak ada | GUI + CLI | Gratis | Opsional |
| ElevenLabs SFX & Music | Text-to-SFX/musik | SDK 456 | aktif; MCP lokal **diarsipkan** | proprietary | MP3 | ✔ MCP hosted `https://api.elevenlabs.io/v1/mcp` | MCP + API | Starter $6/bln; **gratis = non-komersial** | Opsional (berbayar) |
| Suno | Lagu AI | — | — | proprietary | MP3 | Tidak ada | web | Pro/Premier untuk komersial; gratis non-komersial | Opsional (berbayar) |
| Udio | Lagu AI | — | — | — | Unduhan dimatikan | — | — | — | **Hindari** |
| [goldfire/howler.js](https://github.com/goldfire/howler.js) | Audio manager | 25.475 | rilis 2023 | MIT | Duplikat fitur Phaser | Tidak ada | npm | Gratis | **Tidak perlu** |

**Rekomendasi 1.E:** Phaser Sound Manager + audio sprite; SFX dari rfxgen/jsfxr (preset disimpan sebagai JSON → bisa digenerate ulang Claude) + ChipTone (CC0); BGM dari BeepBox/JummBox atau FamiStudio. Stereo pan berdasarkan posisi X cukup (pan tidak bekerja di iOS Safari). AI audio hanya dengan paket berbayar + bukti langganan disimpan.
