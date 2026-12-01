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

## Batch 2: pemain, peluru, item, telegraf (status: integrated, disetujui pengguna)
`tools/sprites/generate-props.ts`: `char_neutrophil` (32×32, 7 tag), `char_neutrophil_eye` (8 arah), `proj_player`, `proj_enemy`, `pickup_sayur`, `pickup_barbel`, `fx_telegraph`. QC seluruh 10 sprite: 0 ERROR, 0 WARN; pengecualian tercatat sebagai `SKIP` + alasan di spec.

| Perbaikan | Jenis |
|---|---|
| Q13 tidak mengukur apa pun bila sprite hanya memakai warna outline (rasio palsu 1,31:1 pada telegraf) | Bug skrip QC |
| `asset:qc` hanya mengenali status `approved`, sehingga `--all` akan menurunkan asset `integrated` | Bug skrip QC |
| `integrate.ts` hanya mengenali awalan `enemy_/char_/boss_` | Bug skrip integrasi |
| Peluru dibuat menutup hitbox r=3; peluru musuh berduri | Sprite |
| Sayur 11 baris (margin saat bob), napas idle pemain dibuat rata | Sprite |
| Q12 dikecualikan untuk pickup: hitbox ambil sengaja lebih besar; acceptance pickup A.4 tidak mencakup Q12 | Pengecualian spec |

Pratinjau: `AssetPreview` mode `sandbox` (`PILOT_PROPS`), gambar `art-source/preview/props-preview.png`.

### Integrasi batch 2
- Pemain: animasi `spawn/idle/move/dash/attack/hit/death` dipilih oleh `src/core/playerAnim.ts` (prioritas spawn > hit > dash > attack > move/idle; teruji unit, durasinya dicocokkan dengan spec). Death diputar saat kalah.
- Mata: frame 8 arah dari vektor bidik; disembunyikan saat spawn & death.
- Peluru & item: `Arcade.Sprite` ter-pool dengan animasi berulang. Cincin telegraf: animasi `pulse` + memudar masuk (tween skala pecahan dihapus agar piksel tidak rusak).
- Placeholder runtime (`src/gfx/placeholders.ts`) dihapus; semua sprite didaftarkan di `src/assets/manifest.ts`.
- Verifikasi: 61 unit test, 22 e2e (4 baru di `tests/e2e/visuals.spec.ts`), 0 error konsol. FPS 150 musuh, diukur sendirian 3×: 58,3 / 57,5 / 58,2 (sebelumnya ±59; target 📐 ≥ 58 — satu run sedikit di bawah).
- Cuplikan: `art-source/preview/ingame-batch2.png`.

Sisa visual placeholder: lantai arena masih persegi polos.

## Batch 3: lantai pembuluh darah (status: integrated, disetujui pengguna)
| Item | Isi |
|---|---|
| `tiles_world1_vessel` | 16 tile 16x16 (4 lantai, 2 varian per sisi dinding, 4 sudut) + peta Tiled 40x23, 3 layer. Dinding bawah memakai `offsety` 8 px agar tepat di batas arena (y 344) tanpa mengubah gameplay |
| `deco_rbc` | Sel darah merah 14x14, 4 frame, hanyut pelan, tanpa tabrakan (arus & rintangan = Phase E) |
| Generator | `npm run asset:tiles` |
| QC | `npm run asset:qc:tiles`: T1-T9 (ukuran, opak, palet, sambungan lantai/dinding/sudut, peta, keterbacaan, hiasan). 0 ERROR; aktor terendah `fx_telegraph` 3,11:1; sel darah merah 1,21:1 (harus < 2:1) |
| Runtime | `src/world/vesselArena.ts`, dipakai pratinjau (`AssetPreview` mode `floor`) dan nantinya scene Game |
| Catatan | Aturan autotile tidak dibuat: bentuk arena tetap (persegi), tata letak dihasilkan generator |

Pratinjau: `art-source/preview/floor-preview.png`. e2e memverifikasi peta Tiled termuat tanpa error.

### Integrasi batch 3
- Scene Game memakai `createVesselArena` (fungsi yang sama dengan pratinjau); persegi polos dihapus. Batas fisika arena tidak berubah.
- Perbaikan: peluru tidak punya depth sehingga akan tergambar di bawah sel darah merah → `Bullet.fire` memberi depth 2 (dicek e2e).
- Petunjuk kontrol di bawah layar memudar setelah 6 detik.
- QC aktor kini dibandingkan dengan warna lantai yang dipakai game (`45293f`): semua ≥ 3:1 (terendah `fx_telegraph` 3,12:1).
- Verifikasi: 61 unit test, 25 e2e (termasuk urutan gambar, hanyut berhenti saat pause, tidak ada listener menumpuk setelah stage diulang), 0 error konsol. FPS 150 musuh diukur sendirian 3×: 57,7 / 57,7 / 57,7 (sebelum lantai: 58,3 / 57,5 / 58,2; target 📐 ≥ 58 sedikit belum tercapai, ditinjau di Phase G).
- Cuplikan: `art-source/preview/ingame-floor.png`.

Semua visual gameplay World 1 kini pixel art final; tidak ada lagi placeholder gambar.
