# Body Defense — 5. Asset Production Matrix

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.

Metode: **AI** = draft AI + cleanup manual · **M** = manual · **P** = procedural (kode/partikel/shader) · **AI+M** = kombinasi.
| Kategori | Asset | Ukuran | Frame/varian | Metode | Prioritas |
|---|---|---|---|---|---|
| Player | Neutrofil (body + mata 8 arah) | 32² | ±37 frame | AI+M | P0 |
| Player | Makrofag, Sel T | 32² | ±37 frame masing-masing | AI+M | P1/P2 |
| Musuh | Basil, Kokus, Virus Influenza | 16–32² | 15–25 frame masing-masing | AI+M | P0 |
| Musuh | Spirilum, Virus Pembelah, Spora Jamur, Amuba | 16–32² | 15–25 | AI+M | P1 |
| Musuh | Cacing (segmen) | 16² ×3 | 14 | M + P (gerak) | P2 |
| NPC | Probiotik | 16² | 8 | AI+M | P1 |
| Boss | Koloni Sepsis | 128² | ±50 | AI+M | P0 |
| Boss | Influenza Prime, Cacing Pita, Superbug | 96–128² | ±50 | AI+M | P1–P3 |
| Item | Sayur, Barbel, Vitamin C, Antibodi, Demam, Memori Imun | 16² | 4 (bob/kilau) | M | P0–P1 |
| Proyektil | Granula, duri virus, spora, cincin boss, charge Sel T | 6–12² | 2–4 | M + P (trail) | P0 |
| Environment | Tileset Pembuluh Darah + sel darah merah + dekorasi | 16² | ±60 tile + 6 prop animasi | M (+AI untuk ide) | P0 |
| Environment | Tileset Paru, Usus | 16² | ±60 tile masing-masing | M | P1/P2 |
| Environment | Latar parallax organ | 640×360 | 2–3 layer | AI+M | P1 |
| UI | Hati, ikon ability/upgrade (±20), tombol, panel 9-slice, kursor bidik, HP bar boss | 8–32² | — | M | P0–P1 |
| UI | Font pixel (lisensi OFL/CC0), logo "Body Defense" | — | — | M / font gratis | P0 |
| UI | Portrait Dr. Imun, ilustrasi Ensiklopedia | 64² / 128² | 4 ekspresi | AI+M | P1 |
| VFX | Muzzle flash, impact, ledakan sel, darah/plasma partikel, telegraf spawn, aura power-up, pickup sparkle | 8–32² | 4–8 | M + P | P0 |
| VFX | Hit flash (shader tint putih), screen shake, damage number, slow-mo kill boss | — | — | P | P0 |
| VFX | Arus darah, partikel napas, gelembung asam | — | — | P | P1/P2 |
| Audio | SFX (±30): tembak, hit, mati per jenis, dash, pickup, UI, boss telegraf | — | — | Generator SFX + edit | P0–P1 |
| Audio | Musik: title, per organ (3), boss, hasil | 1–3 menit loop | — | Tracker/DAW atau AI (lisensi dicek) | P1 |
| Marketing | Key art/cover itch.io, screenshot, GIF trailer | 630×500 dll | — | AI+M / vektor | Phase H |
