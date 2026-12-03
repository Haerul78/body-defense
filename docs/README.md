# Body Defense — Phase 2: Pre-Production & Technical Research

> Status: **dokumen perencanaan saja.** Project asli (`[folder proyek Java lama]`) read-only.
> Tidak ada dependency diinstal, tidak ada kode/asset final, tidak ada repo GitHub dibuat.
> Baseline: Laporan Analisis Phase 1 (Java Swing, 9 kelas, `Gameplay.java` god class, 7 bug utama, asset campur gaya).

## Context
Body Defense (tugas besar PBO, Java Swing) akan dibangun ulang sebagai game web untuk portofolio dan kemungkinan rilis publik.
Keputusan tetap: **Phaser + TypeScript + Vite + Arcade Physics, 2D pixel art, web browser**. Project baru akan dibuat di
`[folder project]` **setelah** dokumen ini disetujui. Dokumen ini menjawab 6 task Phase 2 dan berakhir dengan
9 deliverable. Setelah disetujui, satu-satunya langkah berikutnya = menyimpan dokumen ini ke `[folder project]\docs\`
(dipecah per deliverable, **tanpa scaffold/kode/dependency**), lalu berhenti dan menunggu persetujuan untuk Phase A.


## Daftar dokumen

- [1. GitHub Repository Research](01-repository-research.md)
- [2. Claude Skills Architecture](02-claude-skills-architecture.md)
- [3. Game Design Document](03-game-design-document.md)
- [4. Art Direction Document](04-art-direction.md)
- [5. Asset Production Matrix](05-asset-production-matrix.md)
- [6. Technical Architecture](06-technical-architecture.md)
- [7. Development Roadmap](07-development-roadmap.md)
- [8. Risk Assessment](08-risk-assessment.md)
- [9. Technology Decision Record](09-technology-decision-record.md)
- [ADDENDUM A — Revisi Phase 2 (atas tinjauan pengguna)](10-addendum-a.md)
- [Laporan Phase A (Foundation)](11-phase-a-report.md)
- [Laporan Phase B (Core Gameplay)](12-phase-b-report.md)
- [Riset generator sprite pixel gratis](13-free-sprite-tools.md)
- [Laporan Phase C (pilot gratis)](14-phase-c-pilot-report.md)
- [Laporan Phase E (boss & arus darah)](15-phase-e-report.md)
- [Laporan Phase F (UI, audio & progression)](16-phase-f-report.md)
- [Laporan Phase G (World 2)](17-phase-g-report.md)
- [Laporan Phase G (kandidat rilis)](18-release-candidate.md)
- [Laporan Phase H (persiapan rilis)](19-phase-h-release-prep.md) · [teks halaman rilis](release/halaman-rilis.md)


---

## Verifikasi dokumen
- Setiap repository di §1 memiliki URL, stars, aktivitas terakhir, dan lisensi yang diverifikasi (atau ditandai "belum terverifikasi").
- Tidak ada klaim dukungan Claude/MCP tanpa bukti.
- Mapping §6.16 mencakup semua perilaku dari 9 kelas Java lama.
- Disimpan 2026-12-01 sebagai 9 deliverable (`01`–`09`) + `10-addendum-a.md` + README ini. Phase A (scaffold) dan pembuatan skill (lihat addendum A.5) menunggu persetujuan terpisah, termasuk jawaban §2.6.
