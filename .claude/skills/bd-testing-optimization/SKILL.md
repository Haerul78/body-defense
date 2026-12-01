---
name: bd-testing-optimization
description: Test, playtest, and profile Body Defense — unit tests, Playwright e2e, automated playtests in a real browser (screenshots, console errors, FPS), regression checks for the old Java bugs, bundle size. Use this skill whenever the user asks to test, verify, playtest, check performance, find why something breaks in the browser, or confirm a change works in the actual game, and after any significant gameplay change.
---

# Body Defense — Testing & Optimization

Tugasmu membuktikan, bukan mengasumsikan. Laporkan hasil yang benar-benar diamati (angka, screenshot, log), termasuk kegagalan.

## Lapisan test
| Lapisan | Perintah | Untuk |
|---|---|---|
| Statis + unit | `npm run check` | tipe, lint, format, logika `src/core` & `tools/lib`, build produksi |
| E2E | `npm run test:e2e` | boot tanpa error, alur scene, pause/resume, save setelah reload, spike loader & scaling |
| Playtest interaktif | Playwright MCP (`.mcp.json`) | memainkan build, melihat, screenshot, membaca konsol |

## Debug API (`window.__BD__`, aktif di dev atau `?debug`)
`ready`, `storage`, `activeScenes()`, `goto(sceneKey, data)`, `endRun(win)`, `spike`, `game` (instance Phaser).
FPS aktual: `window.__BD__.game.loop.actualFps`. Tambahkan hook debug baru di `src/debug.ts` bila test membutuhkannya — jangan menyentuh internal Phaser dari test bila ada jalur debug API.

## Playtest dengan Playwright MCP
1. Pastikan dev server jalan (`npm run dev`) — atau `npm run build && npm run preview` lalu buka `http://localhost:4173/?debug` untuk build produksi.
2. Buka halaman, tunggu `window.__BD__.ready === true`.
3. Jalankan skenario (gerak, bidik, pause, menang/kalah, retry, kembali ke peta); ambil screenshot di titik penting.
4. Kumpulkan: error konsol, `actualFps` rata-rata ±5 detik, scene aktif di tiap langkah.
5. Tulis laporan ke `docs/qa/<tanggal>-<topik>.md`: skenario, hasil, screenshot, bug (langkah reproduksi), saran perbaikan → serahkan ke `bd-phaser-dev`.

## Regresi versi Java (wajib tetap lulus mulai Phase B)
Damage boss hanya satu jalur · timer/loop berhenti saat stage selesai · tidak ada timer bocor saat bolak-balik menu · spawn tidak di dekat player · kontak boss tidak instan-mati · tembakan pertama instan · kanvas utuh di DPI 125%.

## Target performa (📐, divalidasi Phase G)
≥ 58 FPS rata-rata dengan 150 entitas aktif · 0 error konsol · unduhan awal < 10 MB.
Untuk menganalisis bundle: `npm run build` lalu periksa ukuran di `dist/assets`.
