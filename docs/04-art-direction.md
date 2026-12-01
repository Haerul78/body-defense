# Body Defense — 4. Art Direction Document

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.


### 4.1 Pilar visual
1. **Terbaca dalam 0,2 detik** — siluet & warna membedakan kawan/lawan/peluru.
2. **Lucu tapi mengancam** — patogen bermata, ekspresif, tidak menjijikkan (aman untuk pelajar).
3. **Organ sebagai panggung** — tiap organ punya palet suhu berbeda, latar lebih redup dari aktor.
4. **Satu gaya** — pixel art top-down murni, outline gelap 1 px, tanpa anti-aliasing, tanpa campur vektor di gameplay.

### 4.2 Spesifikasi teknis
- Resolusi logis 640×360, scale integer (×2 = 1280×720, ×3 = 1920×1080), `pixelArt: true`.
- Tile 16×16. Pivot sprite di tengah (top-down).
- Perspektif **top-down murni** (bukan 3/4): sel & patogen dilihat dari atas.
- **Arah**: tubuh sel umumnya simetris radial → **1 arah** + layer "mata/nukleus" 8 arah yang menatap kursor; tidak merotasi sprite pixel art (menghindari distorsi) kecuali peluru & segmen kecil.
- Palet master: **Resurrect 64** (Lospec) dengan subset per faksi; dikunci lewat ImageMagick `-remap` + validator (ketentuan pemakaian palet dicek di Phase C).

### 4.3 Kode warna
| Kelompok | Warna dominan |
|---|---|
| Player / sel imun | Putih–cyan–teal (kontras tinggi) |
| Peluru player | Kuning-putih terang |
| Bakteri | Hijau–kuning limau |
| Virus | Magenta–merah ungu |
| Parasit | Oranye–cokelat |
| Jamur | Ungu–lavender |
| Peluru musuh | Merah-oranye dengan inti terang |
| Probiotik (netral) | Biru muda dengan simbol "+" |
| Arena: Darah / Paru / Usus | Maroon gelap / pink-salmon pucat / oker-cokelat hangat (saturasi rendah) |

### 4.4 Spesifikasi karakter & animasi
| Karakter | Ukuran | Animasi (frame @ fps) | Arah |
|---|---|---|---|
| Neutrofil / Makrofag / Sel T | 32×32 | Idle 6@8 · Move ("walk") 6@10 · Dash ("run") 4@16 · Attack/recoil 3@16 · Hit 2@12 + flash · Death 8@12 · Spawn 4@12 | Tubuh 1, mata 8 |
| Musuh kecil (Kokus) | 16×16 | Idle/Move 4@8 · Hit 2 · Death 5 | 1 |
| Musuh sedang (Basil, Virus, Amuba) | 24×24 – 32×32 | Idle 4 · Move 6 · Attack/telegraf 4 · Hit 2 · Death 6–8 | 1 (Spirilum 8 arah via rotasi 45°) |
| Cacing parasit | segmen 16×16 | Kepala 4 · badan 2 · ekor 2 · death 6 | Rotasi procedural |
| Boss | 96×96 – 128×128 | Idle 6 · Move 6 · Attack per fase 6–8 · Transisi fase 8 · Hit flash · Death 12–16 | 1 |
| Dr. Imun (portrait UI) | 64×64 | Idle bicara 4 · ekspresi 4 variasi | — |
Format export: PNG + JSON atlas (hash) dengan *frame tags* `idle|move|dash|attack|hit|death|spawn`; nama `char_neutrophil`, `enemy_bacil`, `boss_sepsis`.

### 4.5 Konsistensi karakter
1. **Character sheet** per karakter (siluet, palet terkunci, ukuran, ekspresi, frame idle acuan).
2. Frame idle final menjadi **referensi tunggal** semua animasi (manual atau AI).
3. Validasi otomatis: ukuran frame, hanya warna palet master, transparansi biner, outline, pivot.
4. Review visual: lembar kontak semua animasi berdampingan sebelum masuk game.

### 4.6 Pipeline produksi
- **Utama (pixel art)** ✎: konsep (PixelLab; RD sebagai pembanding; 3–4 varian, dipilih pengguna) → base sprite → snap grid (proper-pixel-art/unfake.js) → remap Resurrect 64 → cleanup & outline di **Pixelorama** → animasi (PixelLab dari base / pose kunci + in-between manual / prosedural; **tanpa interpolasi AI optik**) → tag → ekspor CLI + konverter JSON (A.2) → QC & preview (A.4) → packing → oxipng → `load.aseprite`.
- **Alternatif vektor** (key art, logo, ilustrasi Ensiklopedia, portrait Dr. Imun besar): Inkscape (CLI ekspor PNG) atau ilustrasi AI + cleanup.
- **Alternatif skeletal** (hanya boss ≥ 128 px atau cutscene, bila disetujui): Rigby2D (AutoRig dari file Aseprite, runtime Phaser resmi, MCP) → cadangan Spine Pro. Alternatif 3D → pixel untuk boss 8 arah: Blender render ortografis + cleanup yang sama.
- **Prosedural** (selalu): squash/stretch, wobble membran (Mesh/tween), hit-flash, partikel.
- Asset lama **tidak dipakai ulang langsung** (resolusi & gaya berbeda); hanya sebagai referensi konsep (virus.png → Influenza Prime, bakteria.png → Basil, doctor.png → Dr. Imun).
