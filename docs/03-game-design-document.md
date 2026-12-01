# Body Defense — 3. Game Design Document

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.


### 3.1 Visi
*"Kamu adalah sel imun. Tubuh sedang diserang. Bertahanlah, pelajari musuhmu, dan pulihkan setiap organ."*
Top-down twin-stick shooter berbasis gelombang (wave), sesi 3–6 menit per stage, edukasi kesehatan disampaikan lewat
musuh, arena, dan Ensiklopedia — bukan lewat teks panjang di tengah aksi.
Target pemain: pelajar SMP–mahasiswa & pemain kasual web; durasi konten MVP ±45–60 menit, total ±3–4 jam + replay.

### 3.2 Core loop
```
Pilih organ/stage → Briefing singkat (1 fakta) → Wave 1..N (tembak, hindari, kumpulkan drop)
   → antar-wave: pilih 1 dari 3 upgrade → Boss (stage terakhir organ) → Hasil (skor, rank, fakta, unlock)
   → Memori Imun (mata uang meta) → upgrade permanen / buka karakter / Ensiklopedia → stage berikutnya
```

### 3.3 Kontrol
| Aksi | Keyboard + Mouse | Gamepad (P1) |
|---|---|---|
| Gerak | WASD | Stik kiri |
| Bidik | Mouse | Stik kanan |
| Tembak | Tahan klik kiri (tembakan pertama **instan**, lalu cadence) | RT |
| Dash (i-frame 0,25 s) | Space / Shift | LT / A |
| Ability | Q / klik kanan | RB |
| Pause | Esc / P | Start |

### 3.4 Mekanik inti (dengan baseline dari versi Java)
Skala: versi lama 1200 px lebar → versi baru resolusi logis **640×360** (faktor ≈0,53).
| Parameter | Java lama | Baru (awal, akan di-balance) |
|---|---|---|
| Kecepatan player | 5 px/15 ms ≈ 333 px/s | 150 px/s (+dash 420 px/s, 0,15 s, cd 0,8 s) |
| HP player | 3 hati | 3 hati (+ i-frame 1 s setelah kena) |
| Fire rate | 4/s (250 ms) | 4/s, tembakan pertama instan |
| Peluru | 666 px/s, range 300 px | 360 px/s, range 170 px |
| Musuh dasar | 66 px/s, 1 HP | 45 px/s, 2 HP, steering + separasi |
| Boss | 180 px, HP 30, kontak = mati | 96–128 px, HP 120+, 3 fase, kontak = 1 hati |
| Spawn | acak di mana saja | dari tepi arena dengan telegraf 0,8 s, radius aman 90 px dari player |
| Batas arena | wrap-around | dinding organ (wrap dihapus — membingungkan bersama musuh pengejar) |

### 3.5 Karakter (sel imun)
| Karakter | Peran | Senjata | Ability | Status |
|---|---|---|---|---|
| **Neutrofil** (hero utama) | Seimbang | Tembakan granula cepat | *NET Trap*: jaring memperlambat musuh 3 s | MVP |
| **Makrofag** | Tank, jarak dekat | Semburan 3 arah pendek | *Fagositosis*: telan musuh kecil di depan, pulihkan ½ hati | P1 (unlock World 1) |
| **Sel T Pembunuh** | Damage tinggi | Peluru tembus (pierce) | *Perforin Strike*: tembakan charge besar | P2 (unlock World 2) |
Mentor/narator: **Dr. Imun** (meneruskan identitas logo dokter lama) muncul di briefing & hasil stage.

### 3.6 Musuh
| Musuh | Kelompok | Perilaku | Organ | Prioritas |
|---|---|---|---|---|
| Basil (bakteri batang) | Bakteri | Pengejar dasar (pewaris musuh lama) | Semua | P0 |
| Kokus | Bakteri | Kawanan kecil cepat, HP 1 | Darah | P0 |
| Spirilum | Bakteri | Gerak zig-zag lalu menerjang | Darah/Usus | P1 |
| Virus Influenza | Virus | Menjaga jarak, menembak duri lambat | Paru | P0 |
| Virus Pembelah | Virus | Saat mati membelah jadi 2 kecil | Paru | P1 |
| Spora Jamur | Jamur | Diam, melepaskan spora berkala (turret) | Paru | P1 |
| Amuba | Parasit | Blob lambat, membelah saat kena | Usus | P1 |
| Cacing Parasit | Parasit | Tubuh bersegmen, hanya kepala yang rentan | Usus | P2 |
| **Probiotik** (bukan musuh) | Bakteri baik | Netral; menembaknya mengurangi skor/combo | Usus | P1 (nilai edukasi) |

### 3.7 Boss (multi-fase)
| Boss | Organ | Fase 1 (100–66%) | Fase 2 (66–33%) | Fase 3 (<33%) | Prioritas |
|---|---|---|---|---|---|
| **Koloni Sepsis** | Pembuluh darah | Mengejar + cincin peluru 8 arah | Memanggil Kokus, terbawa arus | Dash berulang + cincin rapat | P0 (boss MVP) |
| **Influenza Prime** (sprite virus lama) | Paru | Duri spiral | Klon ilusi 2 buah | Bullet-hell + tarikan napas | P1 |
| **Cacing Pita Raksasa** | Usus | Segmen menyapu arena | Segmen terlepas jadi musuh | Kepala mengamuk + zona asam | P2 |
| **Superbug** (final) | Semua | Kebal satu jenis peluru per fase → pemain wajib variasi | — | — | P3 |
Semua boss: HP bar di bawah layar, telegraf serangan ≥0,5 s, jeda rentan antar pola.

### 3.8 Stage & arena organ
| World | Organ | Mekanik lingkungan | Stage | Prioritas |
|---|---|---|---|---|
| 1 | **Pembuluh Darah** | Arus darah mendorong entitas ke satu arah; sel darah merah sebagai rintangan bergerak | 1-1, 1-2, 1-3 Boss | P0 (MVP) |
| 2 | **Paru-paru** | Siklus "napas" menarik/mendorong peluru & musuh; lendir memperlambat | 2-1, 2-2, 2-3 Boss | P1 |
| 3 | **Usus** | Zona asam merusak, probiotik netral | 3-1, 3-2, 3-3 Boss | P2 |
| 4 | Luka kulit / otak (opsional) | — | — | P3 |
Tiap stage: 3–5 wave data-driven, wave terakhir = mini-elite atau boss.

### 3.9 Wave, combo & skor
- **Wave**: daftar spawn (jenis, jumlah, interval, titik tepi). Wave berikut mulai saat sisa musuh ≤ 10% atau timer habis.
- **Combo**: setiap kill dalam 2 s menaikkan multiplier ×1 → ×5; terkena damage atau menembak probiotik = reset.
- **Skor**: poin musuh × multiplier + bonus wave tanpa damage + bonus waktu. **Rank S/A/B/C** per stage (bintang 1–3).

### 3.10 Upgrade, power-up, ability
- **Upgrade antar-wave (roguelite-lite)**: pilih 1 dari 3 — fire rate, damage, pierce, multishot, kecepatan peluru, kecepatan gerak, radius magnet, HP maks (+1, sekali), cooldown ability. Berlaku selama 1 stage.
- **Power-up drop (sementara, 8 s)** — pewaris item lama: *Sayur* = +1 hati (tetap), *Barbel* = perisai 1 hit (tetap), *Vitamin C* = fire rate ×1,5, *Antibodi* = peluru homing, *Demam* = aura damage.
- **Inventory**: **tidak dibuat** — loadout upgrade cukup ditampilkan di layar pause; inventory menambah UI tanpa nilai gameplay untuk sesi pendek.

### 3.11 Progression & replayability
- Stage terbuka berurutan (versi lama: semua terbuka) — rank & bintang disimpan.
- **Memori Imun** (mata uang meta dari skor) → upgrade permanen kecil (maks +15% stat) & unlock karakter.
- **Ensiklopedia Patogen**: entri terbuka saat musuh pertama kali dikalahkan; berisi ilustrasi, perilaku, fakta, sumber.
- Replay: rank S, tantangan per stage (mis. "tanpa dash"), mode **Infeksi Kronis** (endless, P2), seed harian (P3).
- **Kesulitan**: Mudah / Normal / Sulit (multiplier HP musuh, kepadatan spawn, kecepatan peluru musuh) + scaling per wave.

### 3.12 Edukasi & storytelling
- Fakta muncul hanya di: briefing (1 kalimat), layar hasil, Ensiklopedia, loading. Tidak ada pop-up saat bertarung.
- Setiap fakta punya `source` (WHO, Kemenkes RI, CDC, buku teks) dan direview sebelum rilis.
- Narasi ringan: Dr. Imun memandu "misi pemulihan" tubuh pasien; World 3 memperkenalkan bakteri baik; final boss mengangkat isu resistensi antibiotik.
- Bahasa: Indonesia (utama) + Inggris.

### 3.13 UI/HUD
HUD: hati (kiri atas) · skor & combo (kanan atas) · wave x/y (tengah atas) · cooldown dash/ability (kiri bawah) · HP bar boss (bawah tengah) · indikator musuh di luar layar.
Layar: Title → Pilih Karakter → Peta Organ (pilih stage) → Game (+HUD) → Pilih Upgrade (overlay) → Pause (overlay) → Hasil → Ensiklopedia · Pengaturan (volume musik/SFX, screen shake on/off, flash reduction, bahasa, kontrol).

### 3.14 Prioritas fitur
| Fitur | Nilai gameplay | Kompleksitas | Prioritas |
|---|---|---|---|
| Core shooting + dash + i-frame + 3 musuh + wave + World 1 + boss Sepsis + HUD + skor/combo | Sangat tinggi | Sedang | **P0 (MVP / vertical slice)** |
| Upgrade antar-wave, power-up, save progres, rank, Ensiklopedia dasar, audio | Tinggi | Sedang | **P1** |
| World 2, Makrofag, gamepad, musuh P1 | Tinggi | Sedang-tinggi | **P1** |
| World 3, Sel T, endless mode, cacing bersegmen | Sedang | Tinggi | P2 |
| World 4, Superbug, seed harian, leaderboard online | Rendah-sedang | Tinggi | P3 |

### 3.15 Balancing
- Semua angka di file data JSON (`/src/data`), bukan hard-code.
- Target: Normal — stage 1-1 bisa dimenangkan pemain baru ±70%; boss pertama 2–4 percobaan.
- Mode debug: invincible, skip wave, spawn musuh, overlay hitbox & FPS.
- Kurva: HP musuh ×1,15 per stage, kepadatan +10% per wave, upgrade memberi +10–20% per pilihan.
