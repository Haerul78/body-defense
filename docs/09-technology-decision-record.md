# Body Defense — 9. Technology Decision Record

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.

| # | Keputusan | Alternatif | Alasan | Status |
|---|---|---|---|---|
| TDR-01 | Platform web browser | Desktop Java | Mudah dibagikan untuk portofolio, rilis itch.io | Ditetapkan pengguna |
| TDR-02 | **Phaser 4.2.1** (dikunci) | Phaser 3.90 | v4 stabil sejak 2026-04, v3 tidak dirilis lagi; skill Claude resmi untuk v4 | Ditetapkan pengguna; versi diputuskan dari riset |
| TDR-03 | TypeScript strict + Vite | JS + Webpack | Type safety, HMR cepat, template resmi | Ditetapkan pengguna |
| TDR-04 | Arcade Physics | Matter.js | Cukup untuk lingkaran/AABB, jauh lebih ringan | Ditetapkan pengguna |
| TDR-05 | OOP entity + komposisi + system data-driven | ECS penuh | Skala entitas kecil; lebih mudah dirawat & dipamerkan | Diusulkan |
| TDR-06 | Resolusi logis 640×360, integer scale | 1280×720 / 480×270 | Cocok sprite 32 px, skala bersih ke 720p/1080p | Diusulkan |
| TDR-07 | Pixel art top-down murni, tubuh 1 arah + mata 8 arah | Sprite 8 arah penuh / rotasi sprite | Mengurangi frame ±70%, menghindari distorsi rotasi | Diusulkan |
| TDR-08 | Arena berdinding (wrap dihapus) | Wrap-around (versi lama) | Lebih jelas dengan musuh pengejar & tema organ | Diusulkan |
| TDR-09 | idb-keyval (IndexedDB) + versi skema, fallback localStorage | localStorage saja, localForage | Async, kuota lebih besar, kecil; localForage tidak terawat | Diusulkan |
| TDR-10 | Skeletal/vektor hanya untuk key art, boss besar, cutscene (Rigby2D → cadangan Spine) | Skeletal untuk semua karakter; DragonBones/OpenBone/Rive | Sprite 16–32 px tidak butuh rig; DragonBones usang, OpenBone tanpa lisensi, Rive tanpa runtime Phaser | Diusulkan |
| TDR-11 ✎ | **Pixelorama + konverter `.pxo`→JSON Aseprite**; LibreSprite CLI cadangan; Aseprite + aseprite-mcp opsional berbayar | Aseprite wajib, Piskel | Gratis, CLI headless, MIT; JSON perlu konversi (A.2) | Diusulkan (revisi A) |
| TDR-12 ✎ | **PixelLab utama, Retro Diffusion sekunder**, gerak amorf prosedural, uji ±$5 sebelum komitmen | RD utama, ComfyUI, manual | Biaya/frame lebih rendah, kontrol animasi & konsistensi lebih lengkap (A.3) | Diusulkan (revisi A), menunggu persetujuan biaya |
| TDR-18 | Tetap Phaser 4.2.1, **bukan Phaser AE** | Phaser AE | AE proprietary, API berbeda, tanpa Arcade/Aseprite/Tiled terdokumentasi (A.1) | Diusulkan (revisi A) |
| TDR-19 | QC asset 15 gerbang + preview 3 tingkat + siklus status | Review manual saja | Menjamin setiap asset (AI/manual) layak pakai (A.4) | Diusulkan (revisi A) |
| TDR-20 | 12 skill berlapis dengan kontrak file bersama & skrip di `tools/` | 9 skill per peran | Pemisahan generate/edit/QC/integrate, bisa dipakai CI (A.5) | Diusulkan (revisi A) |
| TDR-13 | Palet Resurrect 64 | Endesga 32, Sweetie 16 | Ramp merah/pink/teal cocok organ & cairan | Diusulkan |
| TDR-14 | Audio: Phaser Sound + rfxgen/jsfxr + BeepBox/FamiStudio | Howler.js, AI audio gratis | Gratis & aman komersial; Howler duplikatif; AI gratis non-komersial | Diusulkan |
| TDR-15 | Packing: Aseprite CLI + free-tex-packer-core + oxipng | TexturePacker | Gratis & MIT; TexturePacker gratis non-komersial | Diusulkan |
| TDR-16 | Tanpa ECS (Group + class), tanpa zustand di MVP | bitECS, miniplex, zustand | Kompleksitas tidak sebanding skala game | Diusulkan |
| TDR-17 | Skill Claude project + skill resmi Phaser + Playwright MCP; bukan `phaser-game-agent` | MCP Phaser berbayar, plugin pihak ketiga | Lokal, gratis, sinkron versi engine | Diusulkan |

## Tambahan Phase A (2026-12-01)
| # | Keputusan | Alternatif | Alasan | Status |
|---|---|---|---|---|
| TDR-21 | TypeScript **6.0.x** (bukan 7.0 yang menjadi npm `latest`) | TS 7.0 | typescript-eslint 8.74 hanya mendukung `typescript <6.1.0` | ✅ Diterapkan |
| TDR-22 | Aksi sekali-tekan di-latch dari event `keydown` per frame | Polling `Keyboard.JustDown` | JustDown kehilangan tap < 1 frame di Phaser 4.2.1 (dibuktikan e2e) | ✅ Diterapkan |
| TDR-23 | `registerAsepriteAnimations` (key `<texture>_<tag>`, repeat per tag) | `anims.createFromAseprite` bawaan | Nama tag global bawaan bentrok antar karakter; repeat tidak diatur | ✅ Diterapkan |
| TDR-24 | Scaffold ditulis manual setara `template-vite-ts` | Clone template | Template mem-pin versi lama (Phaser 4.0.0, Vite 6); tidak ada kode contoh yang perlu dibersihkan | ✅ Diterapkan |
