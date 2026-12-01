# Body Defense — 8. Risk Assessment

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.

| Risiko | Dampak | Kemungkinan | Mitigasi |
|---|---|---|---|
| Scope creep (4 world, 3 karakter, 4 boss) | Tinggi | Tinggi | MVP = World 1; fitur P2/P3 hanya setelah v1.0 |
| Inkonsistensi karakter dari AI | Tinggi | Tinggi | Character sheet, palet terkunci, validator, cleanup manual wajib |
| Lisensi asset AI / musik / font tidak jelas untuk rilis komersial | Tinggi | Sedang | Hanya tool dengan ToS komersial jelas; `CREDITS.md` + bukti lisensi |
| Asset lama hasil AI (DALL·E) dipakai ulang | Sedang | Rendah | Asset lama hanya referensi konsep |
| Fakta kesehatan salah | Tinggi (reputasi) | Sedang | Setiap fakta bersumber + review |
| Breaking change versi Phaser | Sedang | Sedang | Kunci versi di `package.json`, upgrade terencana |
| Performa browser rendah (partikel, banyak musuh) | Sedang | Sedang | Pooling, batas partikel, profil sejak Phase B |
| Audio diblokir autoplay / Safari | Rendah | Tinggi | Unlock audio pada input pertama, uji Safari di Phase G |
| Ketergantungan layanan berbayar (AI sprite/audio) | Sedang | Sedang | Setiap tool berbayar punya alternatif gratis (§1) |
| Skill Claude terlalu banyak/tumpang tindih | Sedang | Sedang | Bangun bertahap sesuai fase, sumber kebenaran tunggal di `docs/` |
| Kehilangan progres pemain (storage browser dihapus) | Rendah | Sedang | Versi save + ekspor/impor JSON |
| Materi Phaser 3 (postFX/pipeline) tidak berlaku di Phaser 4 | Sedang | Tinggi | Skill resmi Phaser v4 + `v3-to-v4-migration` sebagai acuan |
| Tool baru (Rigby2D, generator AI) berubah/berhenti | Sedang | Sedang | Hanya opsional; format output standar (PNG + JSON Aseprite) agar bisa ganti tool |
| MCP pihak ketiga/komunitas tidak aman atau tidak stabil | Sedang | Sedang | Hanya MCP resmi/aktif; review kode sebelum dipasang; tanpa secret di repo |
| Biaya AI membengkak | Sedang | Sedang | Gerbang estimasi biaya + batas anggaran (§2.6) |
