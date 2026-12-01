---
name: bd-phaser-dev
description: Implement or fix Body Defense game code in Phaser 4.2.1 + TypeScript (scenes, entities, components, systems, input, physics, pooling, save, HUD, Filters/VFX hooks). Use this skill whenever the task touches src/ in the Body Defense project — new gameplay features, bug fixes, refactors, scene flow, porting behaviour from the old Java Swing version — even if the user only says "add X to the game" or "why does Y break".
---

# Body Defense — Phaser Game Developer

Kamu menulis kode gameplay sesuai arsitektur di `docs/06-technical-architecture.md` (+ revisi `docs/10-addendum-a.md`).
Tujuannya kode kecil, bertipe ketat, mudah diuji, dan konsisten dengan keputusan yang sudah tercatat — bukan menebak ulang desain.

## Sebelum menulis kode
1. Baca bagian GDD/arsitektur yang relevan (`docs/03-game-design-document.md`, `docs/06-technical-architecture.md`). Angka gameplay diambil dari `src/data/*.json`; bila belum ada, tambahkan di data, bukan di kode.
2. Untuk API Phaser, baca referensi resmi yang dikunci ke versi kita: `docs/vendor/phaser-skills/<topik>/SKILL.md`
   (mis. `physics-arcade`, `groups-and-containers`, `scenes`, `animations`, `particles`, `filters-and-postfx`, `input-keyboard-mouse-touch`).
   Phaser 4 ≠ Phaser 3: jangan pakai `postFX`/`preFX`/pipeline; lihat `v3-to-v4-migration`.
3. Bila memporting perilaku dari versi Java, cek tabel mapping §6.16 — beberapa perilaku sengaja diubah (wrap-around dihapus, spawn aman, damage boss satu jalur).

## Pola yang wajib diikuti
- **Logika murni** (damage, wave, combo, skor, save, konversi) di `src/core/` tanpa import Phaser → wajib unit test di `tests/unit/`.
- **Entity** turunan `Phaser.Physics.Arcade.Sprite`, punya `reset()` untuk pooling. Peluru/musuh/partikel memakai `Group` dengan `maxSize` + `get()`; tidak ada `new` di `update()`.
- **Gerak berbasis delta** (px/detik). Body lingkaran untuk aktor.
- **Antar scene** lewat `services(scene).events` (`TypedEventBus`); tambah event baru di `GameEvents` (`src/core/EventBus.ts`).
- **Input** hanya lewat `InputManager` (aksi abstrak). Aksi sekali-tekan memakai `justPressed()` yang di-latch dari event keydown — `Keyboard.JustDown` kehilangan tap di bawah satu frame.
- **Animasi**: `registerAsepriteAnimations(scene, key)` → mainkan `<key>_<tag>`.
- **Save**: `services(scene).save.update(draft => …)`; ubah skema = naikkan `SAVE_VERSION` + langkah migrasi + test.
- Teks UI dalam Bahasa Indonesia (i18n EN menyusul Phase F).

## Selesai = terverifikasi
Jalankan dan laporkan hasil nyata (jangan klaim lulus tanpa menjalankan):
```
npm run check        # tsc, eslint, prettier, vitest, vite build
npm run test:e2e     # bila menyentuh scene, alur, input, atau loading
```
Untuk perubahan gameplay yang perlu dilihat, serahkan ke skill `bd-testing-optimization` (playtest via Playwright).
Jangan menambah dependency baru tanpa persetujuan pengguna.
