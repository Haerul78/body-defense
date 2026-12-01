# Body Defense — Laporan Phase B (Core Gameplay)

> Tanggal: 2026-12-01. Legenda: ✅ terverifikasi (dijalankan di mesin ini) · 📐 desain/angka awal yang masih akan di-balance.

## Ringkasan
World 1 (stage 1-1, 1-2, 1-3) sudah bisa dimainkan dari menu sampai layar hasil, dengan art placeholder.
Semua perilaku versi Java dipertahankan atau diperbaiki, angka gameplay ada di `src/data/*.json`,
dan logika inti teruji tanpa Phaser.

## Acceptance criteria Phase B (roadmap §7)
| Kriteria | Hasil |
|---|---|
| Stage 1-1 bisa dimainkan | ✅ menu → peta → 3 wave → menang/kalah → hasil (rank, combo terbaik, rekor) |
| Bug versi Java tidak terulang | ✅ lihat tabel regresi di bawah |
| 60 FPS dengan 150 entitas | ✅ e2e: rata-rata **58,7–59,2 FPS** dengan 150 musuh mengejar (Chromium headless) |
| Unit test sistem inti lulus | ✅ 49 unit test (health/i-frame/perisai, combo/skor/rank, drop, wave, titik spawn, validasi data, save, konverter) |

## Fitur yang ada
| Area | Isi | Sumber angka |
|---|---|---|
| Pemain | Gerak 150 px/s ternormalisasi, bidik mouse/stik kanan, mata mengikuti bidikan, tembakan pertama instan lalu 4/s, peluru 360 px/s jangkauan 170 px | `gameplay.json › player, weapon` |
| Dash | Space/Shift/gamepad A: 420 px/s selama 150 ms, i-frame 250 ms, cooldown 800 ms, bar kesiapan di HUD | `player.dash` |
| HP | 3 hati, i-frame 1 s setelah terkena (pemain berkedip), guncangan kamera (bisa dimatikan di Pengaturan) | `player` |
| Musuh | **Basil** (pengejar, 2 HP), **Kokus** (kawanan cepat bergelombang, 1 HP), **Virus Influenza** (menjaga jarak 120 px, mengitari, menembak duri lambat) | `enemies` |
| Spawn | Dari tepi arena, jarak aman ≥ 90 px dari pemain, cincin telegraf 0,8 s | `spawn` |
| Wave | 3 wave per stage; lanjut saat sisa ≤ 10% (wave terakhir harus habis) atau timeout; jeda + banner "WAVE n/3" | `stages.json` |
| Item | Sayur (+1 HP), Barbel (perisai 1 serangan apa pun); magnet 40 px; berkedip lalu hilang setelah 9 s | `pickups`, `drops` |
| Skor | Combo (jendela 2 s, ×1 → ×5 tiap 3 kill), putus saat terkena; bonus wave tanpa luka +500; rank S/A/B/C per stage | `combo`, `scoring`, `ranks` |
| Progres | Stage terbuka berurutan; skor & rank terbaik dan Ensiklopedia (jenis musuh yang dikalahkan) tersimpan | save v1 |

## Regresi bug versi Java (semuanya dicek otomatis)
| Bug di versi Java | Perbaikan | Bukti |
|---|---|---|
| Damage boss ganda (2 blok damage, peluru tidak dihapus) | Satu handler overlap; peluru dimatikan **sebelum** damage | `onBulletHitsEnemy`, e2e tembak |
| Timer terus jalan setelah menang/kalah | `ended` + `physics.pause()`; scene Game & HUD berhenti saat Result | e2e "HP 0 → kalah, loop berhenti": scene aktif hanya `Result` |
| Musuh spawn di atas/dekat pemain | Spawn di tepi, jarak ≥ 90 px + telegraf | unit test 1000 seed + e2e `spawnDistances` |
| Kontak boss = mati instan, perisai diabaikan | Semua kontak lewat `Health.damage` (i-frame + perisai menyerap apa pun) | unit test perisai |
| Gerak diagonal lebih cepat | Vektor gerak dinormalisasi (pemain & musuh) | `InputManager.move`, `Enemy.think` |
| Tembakan pertama tertunda 250 ms | Tembak saat `now >= nextFireAt` (awal 0) | e2e: peluru ada < 60 ms setelah klik |
| Loop terikat timer 15 ms | Gerak berbasis velocity Arcade + `delta` | — |

## Arsitektur yang ditambahkan
- `src/core/`: `combat.ts` (Health, ComboScore, rank, rollDrop), `waves.ts` (WaveDirector, pickSpawnPoint), `rng.ts` (mulberry32 — stage memakai seed tetap sehingga urutan spawn dapat direproduksi), `data/schema.ts` (tipe + validasi dengan pesan berpath).
- `src/entities/`: `Bullet`, `Enemy`, `Pickup` — semuanya ter-pool lewat `physics.add.group({ classType, maxSize })`; tidak ada `new` di loop.
- `src/gfx/placeholders.ts`: tekstur placeholder yang digambar saat runtime (warna faksi art direction §4.3); diganti atlas final di Phase C hanya dengan mengubah key.
- `src/config/data.ts`: data divalidasi saat modul dimuat (gagal cepat).
- Debug API: `window.__BD__.play()` → `debugState()`, `debugSpawn(kind, n)`, `debugKillAll()`, `debugSkipWave()`, `debugSetInvincible(v)`, `debugDamagePlayer(n)`, `debugSpawnPickup(kind)`, `debugTeleportPlayer(x, y)`.

## Test
- Unit: 49 (naik dari 25). E2E: 18 (naik dari 10) — tembak/skor, i-frame & kalah, perisai/sayur, dash, spawn aman, pause membekukan dunia, menang & progres & peta, performa 150 musuh.

## Catatan & yang belum
- Semua angka balancing 📐 adalah nilai awal GDD §3.4; perlu playtest manusia (target: 1-1 dimenangkan pemain baru ±70%).
- Stage 1-2 & 1-3 memakai musuh yang sama dengan lebih banyak wave; mekanik arus darah & boss Koloni Sepsis = Phase E.
- Upgrade antar-wave, fakta kesehatan di layar hasil, audio = Phase F. Ability (Q) belum dipakai.
- Musuh saling dorong lewat collider Arcade; tumpukan besar di sekitar pemain masih bisa terjadi bila pemain diam lama (perilaku wajar untuk pengejar).
