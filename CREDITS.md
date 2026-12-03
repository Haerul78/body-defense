# Kredit & lisensi pihak ketiga

Sumber kebenaran: `docs/assets/ledger.json`. Berkas ini dirangkum dari ledger tersebut.

## Kode

- **Phaser 4.2.1** — Phaser Studio Inc., lisensi MIT.
- **idb-keyval 6.3.0** — Jake Archibald, lisensi Apache-2.0.
- Teks lisensi kedua pustaka ikut dalam build sebagai `THIRD-PARTY-LICENSES.txt`.
- Skill resmi Phaser (referensi pengembangan, tidak ikut build) — MIT, `docs/vendor/phaser-skills/`.

## Grafis

- **UI (tombol & panel)** — _Pixel UI Pack_ oleh Kenney Vleugels / [Kenney](https://www.kenney.nl), **CC0 1.0**; diwarnai ulang ke palet Resurrect 64.
- **Palet Resurrect 64** — Kerrie Lake ([Lospec](https://lospec.com/palette-list/resurrect-64)).
- **Sprite musuh (basil, kokus, virus influenza)** — karya orisinal project, dibuat prosedural oleh `tools/sprites/generate.ts`.
- **Sprite Makrofag** — karya orisinal project, dibuat oleh `tools/sprites/generate-props.ts`.
- **Sprite pemain (neutrofil + mata), peluru, item (sayur, barbel, Vitamin C, Antibodi, Demam), cincin peringatan** — karya orisinal project, dibuat oleh `tools/sprites/generate-props.ts`.
- **Tileset & peta pembuluh darah, sel darah merah** — karya orisinal project, dibuat oleh `tools/tiles/generate-tiles.ts`.
- **Sprite boss Koloni Sepsis** — karya orisinal project, dibuat oleh `tools/sprites/generate-boss.ts`.
- **World 2 (Paru-paru)** — karya orisinal project: Spora Jamur dan Virus Pembelah (`tools/sprites/generate.ts`), Sel T (`tools/sprites/generate-props.ts`), boss Influenza Prime (`tools/sprites/generate-boss-prime.ts`), tileset & peta paru-paru (`tools/tiles/generate-tiles.ts` dengan `TILE_THEME=lung`).

- **Sampul dan ikon halaman rilis** — disusun dari sprite di atas oleh `tools/marketing/art.ts`.

## Audio

- **Efek suara (26) dan musik (judul, World 1, boss)** — karya orisinal project: disintesis oleh kode di `tools/audio/` tanpa sampel, AI audio, atau asset pihak ketiga; di-encode dengan ffmpeg.

## Font

- **Press Start 2P** — Copyright 2012 The Press Start 2P Project Authors, **SIL Open Font License 1.1**.
  Teks lisensi lengkap disertakan di `public/assets/fonts/PressStart2P-OFL.txt` (ikut terdistribusi bersama build).
