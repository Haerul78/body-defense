---
name: bd-asset-qc
description: Validate and preview Body Defense art/audio assets before they enter the game — sprite sheet size, transparency, pixel grid, palette, pivot/jitter, animation tags, frame timing, looping, hitbox, readability, licensing; then produce previews and record the user's approval. Use this skill whenever an asset was generated, edited, exported, or is about to be integrated, or when the user asks whether a sprite/animation/sound is "good enough", consistent, or ready.
---

# Body Defense — Asset QC (kerangka Phase A)

Skill ini **tidak pernah mengubah asset**. Ia memeriksa, membuat preview, dan mencatat keputusan pengguna.
Aturan lengkap ada di `docs/10-addendum-a.md` §A.4 (gerbang Q1–Q15, QA1–QA2, acceptance criteria per jenis asset).

## Status implementasi
| Bagian | Status |
|---|---|
| Pratinjau in-engine (scene `AssetPreview`, loader Phaser yang sama dengan game) | ✅ ada (Phase A, dipakai spike) |
| Konverter `.pxo` → JSON Aseprite (`npm run asset:export`) | ✅ ada + unit test |
| Skrip QC otomatis `tools/qc/` (Q1–Q15) | ⏳ Phase C |
| Lembar kontak HTML & GIF preview | ⏳ Phase C |
| `docs/assets/specs/`, `status.json`, `ledger.json` | ⏳ Phase C (skema di §A.4–A.5) |

## Alur (target Phase C)
1. Preflight: `npm run doctor -- --json` — pastikan tool yang dibutuhkan ada; bila tidak, laporkan jalur fallback.
2. Baca spesifikasi asset `docs/assets/specs/<id>.json`.
3. Jalankan `npm run asset:qc -- <id>` → laporan ERROR/WARN per gerbang.
4. ERROR → kembalikan ke skill edit dengan daftar perbaikan spesifik. WARN → tampilkan ke pengguna saat preview.
5. Preview 3 tingkat: lembar kontak (1×/2×/4×, latar organ, overlay pivot & hitbox) → GIF per tag → in-engine via `AssetPreview` (Playwright MCP + screenshot).
6. Catat keputusan pengguna (approved / ditolak + catatan) di `docs/assets/status.json`. Hanya `approved` yang boleh diintegrasikan.

Sampai skrip QC Phase C tersedia, lakukan pemeriksaan yang bisa dibuktikan saja (ukuran file/dimensi, muat di `AssetPreview`, tag & durasi dari JSON) dan nyatakan dengan jelas gerbang mana yang **belum** diperiksa.
