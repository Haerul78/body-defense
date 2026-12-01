# Laporan Phase F — UI, audio & progression

Phase F dikerjakan per batch. Daftar tugas lengkapnya ada di [roadmap](07-development-roadmap.md).

## Batch 1 — Upgrade antar-wave & kejelasan peta (2026-12-02)

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Logika upgrade | Tawaran acak tanpa duplikat, batas tingkat, statistik pemain | `src/core/upgrades.ts` |
| Data | 9 upgrade, divalidasi skema | `src/data/gameplay.json` (`upgrades`) |
| Layar pilih | 1 dari 3; mouse, keyboard (1–3, panah + Enter), gamepad | `src/scenes/upgradePick.ts` |
| Layar jeda | Menampilkan upgrade yang dimiliki | `src/scenes/overlays.ts` |
| Layar hasil | Tombol **Lanjut ke** stage berikutnya; setelah 1-3 menyebut World 2 segera hadir | `src/scenes/overlays.ts` |
| Peta | Alasan terkunci ("Menangkan 1-1 dulu") dan keterangan World 2 | `src/scenes/menus.ts` |
| Aturan buka stage | Stage yang pernah dimenangkan tetap terbuka (mis. menang lewat **Tes Boss**) | `src/core/progress.ts` |

Upgrade muncul 0,7 detik setelah wave bersih, game dijeda, dan berlaku selama satu stage: 3 kali di 1-1 dan
1-2, 4 kali di 1-3 (termasuk sebelum boss). **Tes Boss** melewati wave, jadi melawan boss tanpa upgrade.

| Upgrade | Per tingkat | Maks |
|---|---|---|
| Tembakan Cepat | +15% kecepatan tembak | 3 |
| Granula Kuat | +50% kekuatan | 2 |
| Granula Tembus | menembus 1 musuh lagi | 2 |
| Tembakan Ganda | +1 granula (sebaran 12°) | 2 |
| Granula Kilat | +15% kecepatan granula | 3 |
| Gerak Lincah | +10% kecepatan gerak | 3 |
| Daya Tarik | +50% jangkauan ambil item | 2 |
| Membran Tebal | +1 hati maksimum, pulih 1 | 1 |
| Dash Segar | jeda dash −20% | 2 |

### Perbedaan dari GDD §3.10
- **Cooldown ability** diganti **jeda dash**, karena ability belum ada.
- **Granula Kuat +50%**, di atas kisaran +10–20% di GDD §3.15. HP musuh hanya 1–3, jadi +20% tidak mengurangi
  jumlah tembakan untuk membunuh musuh mana pun. Dengan +50%, tingkat 1 baru berpengaruh pada virus influenza
  (3 → 2 tembakan) dan boss; basil baru terpengaruh di tingkat 2.

### Perbaikan bug lama
- **Jeda memajukan waktu game.** Game memakai jam scene Phaser, yang mengikuti jam global. Setelah dijeda,
  waktunya melompat: item bisa langsung hilang, combo putus, serta kebal dan jeda dash selesai. Dibuktikan
  dengan mengembalikan jam scene: jeda 3 detik memajukan waktu game 3,3 detik. Sekarang game memakai jam
  sendiri yang hanya maju saat berjalan, termasuk umur peluru.
- **Tombol bisa terklik hanya dengan melepas mouse di atasnya.** Sekarang harus ditekan dan dilepas di tombol
  yang sama. Layar upgrade juga mengabaikan input 0,5 detik pertama, karena pemain biasanya masih menembak.

### Pengaman damage ganda
Granula tembus mencatat target yang sudah dikenai, sehingga satu granula melukai tiap musuh paling banyak
sekali (diuji dengan tembus 0 dan 1). Granula tetap hancur saat mengenai boss.

### Hasil pemeriksaan
- `npm run check` lulus; 90 unit test.
- `npm run test:e2e`: 51/51 lulus, FPS 150 musuh 58,5.
- Bot playtest: 9/9 menang, rank dikalibrasi ulang. Lihat
  [laporan QA](qa/2026-12-02-bot-playtest-upgrades.md).
- Tampilan layar upgrade, jeda, peta, dan hasil dicek lewat tangkapan layar
  (`art-source/preview/upgrade-pick.png`).

### Belum diuji / terbuka
- Memilih upgrade dengan **gamepad** sudah ditulis tetapi belum diuji (tidak ada gamepad di test).
- Keseimbangan upgrade belum diuji pemain manusia. Boss lebih cepat kalah dengan upgrade; penilaian boss
  "sudah cukup bagus" perlu dicek lagi lewat permainan 1-3 penuh bila dicoba lewat **Tes Boss**.

## Batch 2 — Audio (2026-12-02)

Status: **dipratinjau, menunggu persetujuan pengguna.** Audio belum ada di `public/assets/`.

### Cara mendengar
Jalankan `npm run dev`, buka `http://localhost:5173/?audio=preview`. Layar judul punya tombol
**Dengar Audio** (tiap bunyi dan lagu satu per satu), dan audio juga berbunyi saat bermain. Browser baru
mengeluarkan suara setelah klik pertama.

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| SFX | 26 bunyi: pemain, musuh, boss, wave, upgrade, UI, menang/kalah | `tools/audio/sfx.ts` |
| Musik | 3 loop: judul (64 s), World 1 (68,6 s), boss (68,6 s) | `tools/audio/music.ts` |
| Synth & encode | Sintesis chiptune sendiri; OGG + M4A lewat ffmpeg; render ulang identik | `tools/audio/` |
| QC | QA1/QA2 pada file hasil encode | `tools/qc/audio-qc.ts` (`npm run asset:audio`) |
| Campuran | Volume per bunyi, jarak minimum, pan kiri-kanan | `src/core/audioMix.ts` |
| Pemutar | Crossfade musik, menunggu klik pertama, mengikuti volume di Pengaturan | `src/managers/AudioManager.ts` |

Tiga serangan boss (cincin, dash, panggil) punya bunyi peringatan yang berbeda. Semua karya orisinal:
tanpa sampel, AI audio, atau asset pihak ketiga. Tidak ada dependency baru.

### Hasil QC
- `audio_sfx`: 262 pemeriksaan, 0 ERROR, 0 WARN.
- `audio_music`: 44 pemeriksaan, 0 ERROR, 3 WARN: M4A lebih panjang 17–20 ms karena bantalan encoder AAC,
  sehingga loop-nya bisa berjeda singkat di browser yang memakai M4A. OGG tepat per sampel.
- Ukuran unduhan (satu format): SFX ±0,25 MB + musik ±1,9 MB.

**Cara mengukur kekerasan SFX.** Standar LUFS butuh minimal 0,4 detik, sedangkan banyak SFX lebih pendek.
Karena itu bagian yang berbunyi (tanpa keheningan di ujung) diulang sampai ≥ 3 detik lalu diukur. Angkanya
berguna untuk menyetarakan antar bunyi, tetapi bukan pengukuran LUFS baku untuk file sependek itu.

### Pemeriksaan
- `npm run check` lulus; 98 unit test.
- `npm run test:e2e`: 56/56 lulus (5 di antaranya audio: muat, pemicu, pergantian musik tanpa menumpuk,
  volume 0, dan tanpa mode pratinjau tidak ada audio yang dimuat). FPS 150 musuh 58,0.

### Belum diuji / terbuka
- **Kualitas bunyi belum dinilai.** Pemeriksaan otomatis tidak bisa menilai enak tidaknya didengar.
- Belum diuji di Safari (jalur M4A) dan di perangkat dengan speaker kecil.
- Setelah disetujui: `integrate.ts approve audio_sfx audio_music` → `integrate`, ubah `AUDIO_INTEGRATED`
  menjadi `true`, dan catat di `CREDITS.md`.

## Sisa Phase F
Ensiklopedia · Memori Imun · navigasi menu dengan keyboard & gamepad · bahasa
(id/en) · poles Title dan menu. Power-up sementara (GDD §3.10) belum masuk batch mana pun.
