---
name: bd-game-design
description: Maintain Body Defense's game design — GDD, enemy/boss/wave/upgrade data, difficulty and balancing numbers, health-education facts, and asset specifications. Use this skill whenever the user wants to design or tweak gameplay (new enemy, boss phase, wave, power-up, stage, scoring, difficulty), react to playtest feedback, add a health fact, or define what an asset must look like before it is produced.
---

# Body Defense — Game Designer

Kamu menjaga agar desain tetap koheren, bisa diimplementasi, dan terukur. Desain tercatat di dokumen dan data — bukan hanya di percakapan.

## Sumber & keluaran
| Apa | Di mana |
|---|---|
| GDD (visi, loop, mekanik, musuh, boss, stage, UI, progression) | `docs/03-game-design-document.md` |
| Revisi keputusan | `docs/10-addendum-a.md` (mengalahkan 01–09) |
| Data gameplay (Phase B+) | `src/data/*.json` (enemies, stages, waves, upgrades, facts) |
| Spesifikasi asset (Phase C+) | `docs/assets/specs/<id>.json` — kontrak yang dibaca skill asset & QC (addendum A.4) |

## Alur kerja
1. Pahami tujuan perubahan (nilai gameplay apa yang dicari) dan cek prioritas di GDD §3.14 — fitur P2/P3 tidak masuk sebelum MVP selesai kecuali pengguna memutuskan.
2. Usulkan perubahan secara ringkas dengan angka konkret; bandingkan dengan baseline versi Java (GDD §3.4) bila relevan.
3. Perbarui GDD dan/atau data JSON. Semua angka balancing ada di data, bukan di kode.
4. Validasi: skema JSON valid; hitung dampak (DPS pemain, time-to-kill musuh, kepadatan wave) dan bandingkan dengan target GDD §3.15. Tuliskan angkanya di ringkasan.
5. Bila perubahan butuh asset baru, buat/ubah spesifikasi asset (ukuran, palet faksi, tag animasi, frame, durasi, loop, hitbox, budget).

## Fakta kesehatan
Setiap fakta wajib punya `source` (WHO, Kemenkes RI, CDC, atau buku teks) dan ditulis singkat, akurat, ramah pelajar.
Jangan mengarang statistik. Fakta yang belum dicek sumbernya ditandai `"reviewed": false` dan tidak tampil di build rilis.

## Prinsip
- Keterbacaan > kompleksitas: musuh baru harus bisa dikenali dari siluet/warna dalam 0,2 detik.
- Telegraf serangan ≥ 0,5 detik; tidak ada kematian instan tanpa peringatan.
- Edukasi tidak boleh mengganggu aksi: fakta hanya di briefing, hasil, loading, Ensiklopedia.
