# Body Defense — Laporan Phase C (pilot gratis)

> Tanggal: 2026-12-01. Keputusan pengguna: pakai jalur gratis dulu (riset di `13-free-sprite-tools.md`); PixelLab/Retro Diffusion disimpan sebagai cadangan. Biaya: **Rp0**.

## Hasil
| Asset | Cara dibuat | QC | Status |
|---|---|---|---|
| `enemy_bacil` (24×24, 20 frame) | Prosedural `tools/sprites/generate.ts` | 0 ERROR / 0 WARN | integrated |
| `enemy_coccus` (16×16, 20 frame) | Prosedural | 0 / 0 | integrated |
| `enemy_influenza` (26×26, 20 frame) | Prosedural | 0 / 0 | integrated |
| `ui_kit` (tombol 4 state + panel, 9-slice) | Kenney Pixel UI Pack (CC0) diwarnai ulang | palet R64 OK | integrated |
| `font_press_start_2p` | Google Fonts (OFL 1.1) | — | integrated |

Tiap musuh: tag `idle`, `move`, `hit`, `death`, `spawn`. Persetujuan pengguna tercatat di `docs/assets/status.json`.

## Di dalam game
- Musuh: animasi `spawn` → `move` (berulang), basil menghadap arah gerak, efek `death` diputar oleh sprite ter-pool terpisah (musuh langsung kembali ke pool). Hit tetap memakai flash tint.
- UI: semua tombol 9-slice (normal/hover/tekan/nonaktif), panel di judul/jeda/hasil, font pixel di semua teks (ukuran 8/16/24 px agar tajam).
- Placeholder tersisa: pemain, mata, peluru, item, telegraf spawn.

## Pipeline yang terbukti
`generate` → `asset:qc` (Q1–Q15) → pratinjau (lembar kontak + `AssetPreview` in-engine dari `art-source/`) → persetujuan pengguna → `integrate.ts approve` → `integrate.ts integrate` (cek hash sama dengan saat disetujui) → `public/assets/` → `loadCoreAssets` + `registerAsepriteAnimations`.

## Temuan
- QC menangkap masalah nyata pada generasi pertama (frame menyentuh tepi, napas kokus tersendat, ukuran file) — diperbaiki di generator, bukan di aturan.
- Budget ukuran sprite dinaikkan 12 → 16 KB: pngjs hanya menulis PNG RGBA; oxipng (belum terpasang) akan menurunkannya.
- Animasi `createFromAseprite` tidak dipakai; `registerAsepriteAnimations` mencegah bentrok nama tag antar musuh.

## Verifikasi
`npm run check` lulus (49 unit + build), 18 e2e lulus, 59 FPS dengan 150 musuh beranimasi, 0 error konsol di semua layar.

## Berikutnya (usulan)
1. Sprite pemain (neutrofil 32×32 + layer mata 8 arah), peluru, item, telegraf — dengan generator yang sama.
2. Tileset lantai pembuluh darah 16×16 (arena masih kotak polos).
3. Pasang oxipng + ImageMagick untuk optimasi & remap otomatis.
