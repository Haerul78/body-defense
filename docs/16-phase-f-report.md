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

Status: **disetujui pengguna di chat dan diintegrasikan** (`public/assets/audio/`, 58 file, identik dengan
versi yang dipratinjau).

### Cara mendengar
Audio berbunyi di game biasa (`npm run dev` → `http://localhost:5173`) setelah klik pertama. Untuk menilai
render baru yang belum disetujui, buka `?audio=preview`: audio dimuat dari `art-source/` dan layar judul
menampilkan **Dengar Audio** (tiap bunyi dan lagu satu per satu). Setelah merender ulang
(`npm run asset:audio`), minta persetujuan lagi sebelum `integrate`.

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
- `npm run check` lulus; 98 unit test. Test yang merender tiga lagu diberi batas 30 detik (butuh 6,5 detik
  saat mesin sibuk, melewati batas bawaan 5 detik).
- e2e: 57 test. Test audio lulus 60/60 saat diulang 10×. Satu test audio sempat gagal karena balapan:
  browser membuka kunci audio 30–155 ms setelah klik pertama; test sekarang menunggunya.
- Build produksi (`vite preview`): 29 bunyi termuat, musik judul berbunyi, tanpa error. Unduhan penuh
  3,68 MB (target < 10 MB); folder `dist` 6,5 MB karena berisi dua format.
- **Run e2e penuh dengan audio aktif:**
  - 56/57 (2,9 menit, FPS 58,5), satu-satunya kegagalan adalah balapan di atas;
  - setelah test diperbaiki, mesin sedang sibuk: 49/57 lalu 53/57 (6,4–7,3 menit, FPS 48–54). Yang gagal
    pemeriksaan waktu & FPS, daftarnya berganti;
  - diulang dengan kode yang sama: 54/57 (4,4 menit). Ketiga kegagalan (kontak boss, tiga fase, arus)
    memakai jeda jam dinding sehingga gagal saat browser lambat; `boss.spec` sendirian lulus 33/33.
    Ketiganya sekarang mengikuti jam game atau diperiksa dalam satu panggilan: lulus 15/15, dan tetap
    gagal bila bugnya ditanam (boss tidak kebal saat transisi, arus 2×, kontak boss mematikan);
  - **setelah perbaikan itu: 57/57 dua kali berturut-turut** (2,4 menit, FPS 59,0).
- Apakah audio menurunkan FPS: diukur bergantian 4× di kondisi yang sama, audio aktif 54,3 vs mati 54,5
  (rata-rata). Tidak terlihat pengaruhnya.

### Belum diuji / terbuka
- Test lain yang masih bergantung pada jeda jam dinding bisa gagal lagi saat mesin sibuk (kemarin: perisai,
  dash, jeda pengaman upgrade, animasi pemain). Belum diubah.
- Belum diuji di Safari (jalur M4A) dan di perangkat dengan speaker kecil.

## Batch 3 — Ensiklopedia Patogen (2026-12-02)

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Data | 4 entri (basil, kokus, influenza, Koloni Sepsis), 3 fakta per entri, tiap fakta bersumber | `src/data/codex.json` |
| Validasi | Wajib ada entri untuk tiap musuh dan boss; sumber https; teks ≤ 190 huruf (≤ 360 per entri) | `src/core/data/schema.ts` |
| Layar | Daftar + detail dengan sprite beranimasi; entri terkunci tampil siluet dan "???"; panah/W-S dan Esc | `src/scenes/menus.ts` |
| Layar hasil | "ENTRI BARU: …" dan satu fakta bersumber (entri baru → jenis yang dikalahkan → entri terbuka) | `src/scenes/overlays.ts`, `src/core/codex.ts` |
| Pemeriksaan fakta | Tabel pernyataan ↔ kutipan sumber asli | [qa/2026-12-02-fakta-ensiklopedia.md](qa/2026-12-02-fakta-ensiklopedia.md) |

Entri terbuka saat jenis itu pertama kali dikalahkan, termasuk di run yang kalah. Tidak ada asset baru
(ilustrasi memakai sprite yang sudah ada).

### Fakta kesehatan
Setiap pernyataan dicocokkan dengan halaman sumbernya (WHO, CDC, MedlinePlus, NHGRI). Dua pernyataan umum
tentang bakteri (pembelahan biner, staph berkelompok seperti anggur) **dibuang** karena halaman sumber tidak
bisa dibuka atau tidak memuatnya, dan satu kalimat staph disesuaikan dengan isi halaman. **Ini pemeriksaan
teknis, bukan tinjauan tenaga medis**; GDD §3.12 mensyaratkan review sebelum rilis.

### Bug Phaser yang ditemukan: event keyboard ganda
Pada Phaser 4.2.1, `KeyboardPlugin` kadang memancarkan event DOM yang **sama** berulang saat dua tekanan
masuk di frame yang sama (browser mengirim 3 event, plugin memancarkan 4–6). Efeknya tidak terasa pada
aksi yang idempoten (`InputManager`, memilih upgrade lewat angka), tetapi navigasi yang menggeser pilihan
melompat dua langkah: terukur 9 dari 40 percobaan. Pembantu `onKeyDown` (`src/ui/keys.ts`) membuang event yang
sudah diproses dan pengulangan tombol ditahan; dipakai di Ensiklopedia dan layar upgrade. Test tiga tekanan
cepat gagal 4/12 tanpa perbaikan dan lulus 48/48 dengan perbaikan.

### Pemeriksaan
- `npm run check` lulus; 106 unit test.
- Test Ensiklopedia (6 test) lulus 48/48 saat diulang 8×, termasuk pemeriksaan semua teks muat di panel.
- **e2e penuh (63 test) belum bersih hari ini.** Dua run terakhir: 55/63 dan 53/63, masing-masing 11 menit
  (biasanya 2,5), FPS 36. Yang gagal pemeriksaan waktu/animasi yang sudah lama rapuh (boss, dash, jam game, mata,
  kedip) dan sekali test "kalahkan musuh pertama kali" (lulus 6/6 saat dijalankan sendirian; penyebab
  kegagalannya tidak tercatat). Komputer sedang lambat: test FPS 1 worker memberi **48,0 / 48,3 pada commit
  sebelum Ensiklopedia dan 46,8 / 48,0 dengan Ensiklopedia**, jadi Ensiklopedia tidak terlihat menurunkan
  performa; paginya angka yang sama 59.

### Belum diuji / terbuka
- ~~Ulangi e2e penuh saat komputer kembali cepat~~: selesai di batch 4 (74/74, FPS 59,0).
- Ensiklopedia belum bisa dipakai dengan gamepad (belum ada navigasi menu gamepad).
- Isi fakta belum ditinjau tenaga medis; Bahasa Inggris belum ada (pilihan bahasa belum dibuat).
- Fakta di layar hasil dipilih acak dari entri terkait; belum ada fakta di briefing stage atau layar loading.

## Batch 4 — Navigasi menu (2026-12-02)

Syarat penerimaan Phase F: semua menu bisa dipakai dengan keyboard dan gamepad.

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Aturan fokus | Tujuan fokus dari posisi tombol di layar (daftar, baris, kisi), berputar atas/bawah, melewati tombol nonaktif; pengulangan saat arah ditahan | `src/core/menuNav.ts` |
| Tombol | Bingkai fokus emas, `activate()` (sama dengan klik, termasuk bunyi), `isEnabled` | `src/ui/Button.ts` |
| Pengendali | Keyboard + gamepad + mouse dalam satu kelas | `src/ui/MenuNav.ts` |
| Layar | Judul, pilih sel, peta, pengaturan, Ensiklopedia, jeda, hasil | `src/scenes/menus.ts`, `overlays.ts` |

| | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Pindah fokus | ←↑→↓ atau WASD | D-pad atau stik kiri | melintas di atas tombol |
| Pilih | Enter atau Spasi | A | klik |
| Kembali / lanjutkan | Esc | B atau Start | — |

Fokus awal peta = stage terbuka pertama yang belum dimenangkan. Di Ensiklopedia, fokus pada daftar sekaligus
menampilkan entrinya. Layar upgrade tetap memakai pengendali sendiri (sudah mendukung ketiganya).

### Pengaman terhadap salah pilih
- Enter/A diabaikan 250 ms pertama setelah layar terbuka (pemain sering masih menekan dash/tembak).
- Tombol gamepad yang sudah ditahan saat layar terbuka tidak dihitung sebagai tekanan baru.
- Tekanan keyboard yang terjadi **sebelum** scene dibuat diabaikan (mis. Esc yang membuka layar jeda).
- Event keyboard ganda dari Phaser dibuang (lihat batch 3).

### Gamepad kini teruji (dengan gamepad palsu)
Test memasang `navigator.getGamepads` palsu; Phaser membacanya seperti gamepad sungguhan. Ini juga pertama
kalinya **layar upgrade dengan gamepad** teruji: D-pad memindah kartu, A memilih. Temuan saat menulis test:
B yang tertahan jeda pengaman 250 ms membuat "kembali" tidak jalan; sudah dibuang untuk B (konfirmasi A tetap
dijaga).

### Pemeriksaan
- `npm run check` lulus; 115 unit test (9 baru: aturan fokus dan pengulangan).
- `tests/e2e/menu.spec.ts`: 11 test (7 keyboard, 4 gamepad palsu) lulus 66/66 saat diulang 6×.
- **e2e penuh: 74/74 lulus** (2,9 menit, FPS 150 musuh 59,0) saat komputer kembali cepat. Run ini juga memuat
  semua test batch 2–3 yang sebelumnya belum bersih karena komputer lambat; tidak ada pesan `drawImage`.
- Mutasi: jeda pengaman Enter dimatikan → test gagal. Pengabaian tombol A yang ditahan hanya tertangkap bila
  jeda pengaman juga dimatikan (dua lapis perlindungan saling menutupi); keduanya mati → test gagal.

### Belum diuji / terbuka
- **Gamepad fisik.** Hanya dipetakan sebagai gamepad standar (A=0, B=1, Start=9, D-pad 12–15); perangkat
  dengan pemetaan non-standar belum diuji.
- Layar pratinjau asset (dev) belum memakai navigasi ini.
- Selama menulis test, log server Vite dua kali memuat `Unhandled rejection ... reading 'drawImage'`. Tidak
  muncul saat tiap test dijalankan sendiri atau saat berpindah layar secepat mungkin (6 halaman × 25 putaran),
  dan tidak ditangkap sebagai error halaman. Dugaan: sisa saat halaman ditutup di akhir test; penyebabnya
  belum dipastikan.

## Batch 5 — Memori Imun (2026-12-02)

GDD §3.11: mata uang meta dari skor, dibelanjakan untuk peningkatan permanen kecil (maks +15% per stat).

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Data | `meta.earn` (cara dapat) dan `meta.perks` (5 peningkatan); divalidasi: tiap peningkatan ≤ +15%, semua id ada, gabungan jeda dash (upgrade stage + permanen) < 100% | `src/data/gameplay.json`, `core/data/schema.ts` |
| Logika murni | `memoryEarned`, `nextCost`, `buyPerk`, `refundAll`, `metaBonuses` (tingkat dibatasi 0..maks, id asing diabaikan) | `src/core/memory.ts` |
| Save | **Versi 2**: field `perks` (id → tingkat). Save v1 bermigrasi dengan saldo dan data lain utuh | `core/save/SaveData.ts` |
| Stat | Bonus permanen **dijumlahkan** dengan bonus upgrade stage (bukan dikalikan); stat baru `hitInvulnMs` | `core/upgrades.ts`, `scenes/Game.ts` |
| Layar | "Memori Imun" dari menu judul: beli dengan Enter/klik/A, "Atur Ulang" mengembalikan semuanya | `src/scenes/memory.ts` |
| Hasil | Layar hasil menampilkan `+N Memori Imun (saldo T)`; peta menampilkan saldo | `scenes/overlays.ts`, `menus.ts` |

### Aturan dan angka (semua di `gameplay.json`, belum diuji manusia)
- **Dapat:** 1 Memori per 100 skor; kalah dapat separuhnya; bonus +40 sekali saat stage pertama kali dimenangkan
  (tidak pernah saat kalah). Skor stage 1-1 sekitar 6.000–14.000, jadi satu run ≈ 60–140 Memori.
- **Harga:** tingkat ke-n berharga `harga dasar × n` (Laju Tembak: 30, 60, 90, 120, 150 = 450 sampai maksimal).

| Peningkatan | Efek per tingkat | Tingkat maks | Total maks | Harga dasar |
|---|---|---|---|---|
| Laju Tembak | +3% kecepatan tembak | 5 | +15% | 30 |
| Langkah Ringan | +3% kecepatan gerak | 5 | +15% | 25 |
| Dash Pulih | −3% jeda dash | 5 | −15% | 30 |
| Daya Pikat | +5% jangkauan ambil item | 3 | +15% | 20 |
| Kulit Sigap | +3% waktu kebal setelah terkena | 5 | +15% | 40 |

Membeli semuanya sampai maksimal butuh 450 + 375 + 450 + 120 + 600 = **1.995 Memori** (±15–30 run).
Damage sengaja tidak dijadikan peningkatan: +15% damage tidak mengubah jumlah tembakan untuk musuh mana pun
(HP 1, 2, 3) sehingga tidak terasa.

### Keputusan
- **Atur Ulang mengembalikan 100%.** Tidak ada penyesalan salah beli; harga dihitung ulang dari tingkat yang
  dimiliki, jadi bila harga di `gameplay.json` diubah, pengembaliannya mengikuti harga baru.
- **Dijumlahkan, bukan dikalikan:** upgrade stage maks +45% laju tembak + permanen maks +15% = +60%, bukan ×1,67.
- **Save dibuat v2** (bukan menambah field diam-diam di v1) sesuai aturan migrasi di `SaveData.ts`.
- **Karakter terbuka (Makrofag, Sel T) belum dikerjakan:** GDD menyebut unlock karakter lewat Memori, tetapi
  kedua karakter itu belum punya sprite maupun senjata. Tombolnya tetap terkunci.

### Pemeriksaan
- `npm run check` lulus; unit test 115 → 140 (data, rumus dapat, harga, batas, beli/kembalikan, migrasi save).
- `tests/e2e/memory.spec.ts`: 9 test (keyboard, uang kurang, maksimal + atur ulang, klik + muat ulang,
  efek di game, save melebihi batas, dapat dari skor + bonus sekali, kalah separuh, saldo di peta).
- **e2e penuh: 83/83 lulus** (3,5 menit; 74 lama + 9 baru). Tidak ada pesan `drawImage` di keluaran run ini.
- Mutasi sengaja (semua tertangkap, lalu dipulihkan): Memori kurang satu masih bisa membeli; pengembalian salah
  hitung; bonus menang pertama juga saat kalah; tingkat tanpa batas maksimum; Health tidak memakai
  bonus Kulit Sigap; saldo tidak bertambah setelah run; bonus pertama selalu; pembelian tidak disimpan.
- Tangkapan layar menemukan label "-" untuk tingkat 0 yang ambigu (terbaca minus pada Dash Pulih) → diganti
  "belum ada".

### Belum diuji / terbuka
- **Keseimbangan ekonomi belum dimainkan manusia.** Angka (1 per 100 skor, 1.995 untuk semua) adalah tebakan
  beralasan; perlu dirasakan lewat beberapa run.
- Pembelian hanya lewat menu judul; belum ada tombol pintasan di layar hasil atau peta (hanya teks saldo).
- Bonus permanen belum ikut dimasukkan ke bot playtest, jadi kalibrasi rank dan boss masih tanpa Memori.
- Efek Kulit Sigap/Dash Pulih diuji lewat stat dan `hitInvulnMs`, belum lewat perilaku nyata di layar.

## Batch 6 — Bahasa Inggris (2026-12-02)

GDD §3.12: Indonesia (utama) + Inggris. Pilihan bahasa di Pengaturan sudah ada sejak Phase A tetapi belum
berpengaruh; sekarang seluruh teks permainan mengikutinya.

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Logika murni | `format` (penanda `{nama}`), `createTranslator` (jatuh ke Indonesia lalu ke kunci), `checkDicts` (kunci hilang/berlebih, teks kosong, penanda beda) | `src/core/i18n.ts` |
| Kamus | ±150 kunci per bahasa, datar `kunci -> teks` | `src/data/i18n/id.json`, `en.json` |
| Ensiklopedia | Terjemahan Inggris dengan **sumber identik** per fakta (divalidasi skema yang sama) | `src/data/codex.en.json` |
| Pemakaian | `tr(scene)` mengikuti bahasa di save; `codexOf(scene)`; `<html lang>` ikut berganti | `src/ui/i18n.ts`, `config/data.ts` |
| Layar | Judul, pilih sel, peta, Ensiklopedia, Memori Imun, Pengaturan, HUD, banner, jeda, pilih upgrade, hasil | `src/scenes/*` |

- **Nama dipindah dari data ke kamus:** `name`/`description` upgrade, peningkatan permanen, stage, dan boss
  dihapus dari `gameplay.json`/`stages.json` dan skemanya; `UpgradeState.summary()` kini menerima fungsi nama.
- **Ganti bahasa langsung berlaku:** Pengaturan membangun ulang dirinya dan fokus tetap di baris yang sama.
  Layar lain membaca bahasa saat dibuka. Bahasa awal tetap Indonesia (tidak ditebak dari browser).
- **Dikecualikan:** layar dev (Asset Preview, Dengar Audio, Tes Boss) tetap Indonesia.

### Pemeriksaan
- `npm run check` lulus; unit test 140 → 153 (kamus lengkap, penanda sama, setiap kunci yang dipakai ada,
  tidak ada kunci yatim, Ensiklopedia Inggris bersumber sama).
- `tests/e2e/language.spec.ts`: 7 test — ganti bahasa + fokus + tersimpan, bertahan setelah muat ulang,
  **pindai tiap layar di dua bahasa: tidak boleh ada teks Inggris yang sama dengan teks Indonesia kecuali daftar
  netral** (judul, angka, "RANK S", dst.), teks Inggris tidak keluar dari layar 640×360, Ensiklopedia dan hasil
  berbahasa Inggris, serta banner dalam game (arus, fase, tanpa luka, upgrade, hasil).
- **e2e penuh: 90/90 lulus** (83 lama + 7 baru). Run pertama gagal satu: test Memori yang memainkan dua stage
  penuh (±29 dtk) melewati batas 30 dtk saat komputer sibuk — bukan masalah kode; batasnya dinaikkan ke 90 dtk
  dan test itu lulus.
- Mutasi sengaja (semua tertangkap): teks Indonesia keras di jeda, di catatan Memori, di banner fase, tanpa
  luka, dan arus; fokus Pengaturan tidak dipertahankan. Satu celah ditemukan dan ditutup: banner bersifat
  sementara sehingga pemindaian layar tidak melihatnya — ditambah test banner khusus.
- Tangkapan layar: semua layar Inggris diperiksa; tidak ada tumpang tindih.

### Belum diuji / terbuka
- **Terjemahan ditulis oleh Claude, bukan penutur asli.** Fakta Ensiklopedia diterjemahkan dari versi
  Indonesia yang sudah dicocokkan dengan sumber; sumbernya sama persis, tetapi kalimat Inggrisnya **belum
  dicocokkan ulang kata demi kata dengan halaman WHO/CDC/MedlinePlus/NHGRI** dan belum ditinjau tenaga medis.
- Layar dev tidak diterjemahkan; teks di dalam gambar/sprite tidak ada.
- Kata yang berubah panjang (Inggris umumnya lebih pendek) hanya diperiksa pada resolusi 640×360 dan font
  yang sama; bahasa lain (mis. yang lebih panjang) belum dipertimbangkan.

## Batch 7 — Poles judul dan menu (2026-12-02)

Menu sebelumnya berlatar hampir hitam polos dan satu tampilan Pilih Sel yang kosong. Poles ini **tanpa asset
baru** (memakai sel darah merah dari arena dan sprite pemain yang sudah ada).

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Latar bersama | Pita warna marun → gelap, 12 sel darah di 3 lapis (jauh kecil/redup/lambat, dekat besar), hanyut pelan; kamera memudar masuk 200 ms. Dipasang di judul, pilih sel, peta, Ensiklopedia, Memori Imun, Pengaturan | `src/ui/MenuBackdrop.ts`, `core/color.ts` |
| Judul | Logo naik-turun ±3 px dan tiga musuh mengambang bergantian (gerak pelan berkelanjutan) | `scenes/menus.ts` |
| Pilih sel | Tombol dilebarkan (teks "Makrofag (terkunci)" sebelumnya **meluber dari tombolnya**), panel pratinjau Neutrofil (sprite + mata, peran, senjata) yang mengikuti fokus, catatan "sel imun lain segera hadir" | `scenes/menus.ts`, kamus |

- **Aksesibilitas:** tidak ada kedip. Semua gerak lambat dan kontinu; memudar masuk hanya dari warna latar ke
  scene (bukan putih). Sel darah dibatasi redup (alpha ≤ 0,3) supaya teks tetap terbaca.
- **Pratinjau hanya untuk Neutrofil** karena Makrofag dan Sel T belum punya sprite maupun senjata; tombolnya
  tetap terkunci sehingga tidak bisa difokuskan. Teks peran/senjata hanya ditulis untuk yang benar-benar ada.

### Pemeriksaan
- `npm run check` lulus; unit test 153 → 156 (campur warna).
- `tests/e2e/polish.spec.ts`: 6 test — latar tidak menumpuk listener saat berpindah layar 15×, semua menu
  memakai latar redup di bawah isi, logo bergerak dalam rentang kecil tanpa melompat, **label tombol muat di
  dalam tombolnya di semua layar dan dua bahasa**, pratinjau sel mengikuti fokus (dan Inggris).
- **e2e penuh: 96/96 lulus** (90 lama + 6 baru).
- Mutasi sengaja (semua tertangkap): listener latar tidak dilepas; tombol pilih sel kembali sempit (meluber);
  pratinjau selalu tampil; logo bergoyang 30 px; sel darah terlalu terang.
- Cek label-muat-tombol adalah celah lama: test bahasa sebelumnya hanya memeriksa batas layar, sehingga
  tombol yang teksnya meluber lolos.

### Belum diuji / terbuka
- Tampilan baru dinilai dari tangkapan layar oleh Claude, belum oleh pemain; selera warna/kerapatan sel darah
  bisa disetel di `LAYERS` (`MenuBackdrop.ts`).
- Layar hasil, jeda, dan pilih upgrade (overlay) tidak ikut diubah.
- Tidak ada bunyi saat fokus berpindah (hanya klik); bunyi baru butuh siklus persetujuan audio.
- Judul belum punya logo bergambar, versi game, atau layar kredit (kredit ada di `CREDITS.md`).

## Batch 8 — Power-up sementara (2026-12-02)

GDD §3.10: tiga power-up yang aktif 8 detik (sayur dan barbel sudah ada sebagai efek tetap).

### Yang dibuat
| Power-up | Efek (angka di `gameplay.json` → `powerups`) | Dijatuhkan oleh |
|---|---|---|
| **Vitamin C** | Laju tembak ×1,5 | Basil 4%, Influenza 4% |
| **Antibodi** | Peluru pemain membelok ke musuh/boss terdekat dalam 140 px (maks 240°/dtk, laju tetap) | Influenza 6% |
| **Demam** | Aura radius 46 px: tiap 450 ms melukai 1 semua musuh di dalamnya (juga boss); cincin berdenyut lambat | Kokus 2%, Influenza 4% |

- Mengambil yang sama lagi **menyegarkan** ke 8 detik penuh (tidak menumpuk). Ketiganya bisa aktif bersamaan.
- Semua memakai **jam game** (berhenti saat jeda/layar upgrade). HUD: bilah sisa waktu + nama di bawah bilah dash
  (id/en); banner nama saat diambil.
- Kematian lewat aura tetap menghitung skor, combo, drop, dan entri Ensiklopedia (satu jalur `damageEnemy`).
- Aksesibilitas: cincin Demam hanya berdenyut lambat; 2 detik terakhir berkedip dengan aturan kedip aman
  (maks 3/detik, "Kurangi kilatan" = redup tetap).
- Kode: `core/powerups.ts` (murni: `PowerUps`, `nearestWithin`, `steerToward`, `auraHits`, `PulseClock`),
  skema `PowerUpsData`, `Game.ts` (`updateHoming`, `updateFever`, `collect`), HUD di `overlays.ts`.

### Sprite: disetujui dan terpasang
Tiga sprite item baru (14×14, 4 frame, bob + kilau): **jeruk** (Vitamin C), **Y ungu** (Antibodi), **api**
(Demam), dibuat prosedural (`tools/sprites/generate-props.ts`), warna dari Resurrect 64. QC otomatis: 0 error,
0 peringatan. **Disetujui pengguna di chat** (2026-12-02) setelah pratinjau `powerups-sheet.png` dan
`powerups-floor.png`, lalu diintegrasikan ke `public/assets/sprites/`. Siluet pengganti (`PICKUP_STANDIN_TINT`)
dihapus; `PICKUPS` menunjuk sprite masing-masing. Kredit di `CREDITS.md`.

### Pemeriksaan
- `npm run check` lulus; unit test 156 → 171 (data, penyegaran waktu, bersamaan, target terdekat ke tepi,
  belok terpendek lewat ±180°, aura, denyut).
- `tests/e2e/powerups.spec.ts`: 14 test — tiap jenis (ambil, banner, bilah HUD), penyegaran, bersamaan,
  Vitamin C 1,5× (dihitung dari jumlah tembakan nyata) dan kembali normal, Antibodi (sudut peluru + dua tembakan
  miring mematikan musuh, tanpa Antibodi melenceng), Demam (musuh dalam aura mati, di luar tidak; berhenti setelah
  habis), cincin tidak berkedip saat "Kurangi kilatan", berhenti saat jeda, drop dari musuh, label Inggris.
- **e2e penuh: 113/113** (110 pada run pertama + 3 test sprite final). Run pertama gagal satu test lama (gamepad: arah ditahan) karena
  balapan di test: game baru melihat tombol terlepas di frame berikutnya sehingga satu pengulangan masih bisa
  lolos setelah rilis (gagal 1 dari 8). Test diberi jeda 150 ms sebelum mencatat; lulus 20 dari 20 saat diulang.
- Setelah sprite dipasang: 3 test menjamin tiap jenis memakai sprite sendiri, beranimasi, tanpa warna pengganti
  (mutasi: Vitamin C kembali ke sprite sayur → tertangkap).
- Mutasi sengaja (semua tertangkap): Vitamin C tidak dipakai di loop tembak; Antibodi mati; aura tidak melukai;
  aura tidak berhenti; mengambil ulang menumpuk. Dua test tulisan awal salah (musuh alami ikut terhitung)
  dan diperbaiki sebelum mutasi dijalankan.

### Belum diuji / terbuka
- **Keseimbangan belum dimainkan manusia, dan rank belum dikalibrasi ulang.** Power-up menaikkan skor yang
  mungkin dicapai, jadi ambang rank 1-1…1-3 (dikalibrasi tanpa power-up) bisa jadi terlalu mudah. Bot playtest
  belum memungut power-up.
- Demam melukai boss juga (1 per 450 ms ≈ 2,2 DPS, jauh di bawah peluru); bila terasa curang, mudah dibatasi.
- Bunyi ambil memakai `sfx_upgrade_pick` yang ada; bunyi khusus butuh siklus persetujuan audio.
- Efek visual Vitamin C dan Antibodi hanya di HUD (tidak ada tanda pada sprite pemain).

## Batch 9 — Kalibrasi rank dan bot (2026-12-02)

Laporan lengkap: [docs/qa/2026-12-02-bot-playtest-powerups-memori.md](qa/2026-12-02-bot-playtest-powerups-memori.md).

- **Bot** kini memungut power-up sementara, mencatat aktivasinya, dan bisa memakai Memori Imun maksimal
  (`BOT_META=max`). Hasil per kampanye disimpan di `docs/qa/data/` (Playwright menghapus `test-results/` tiap run).
- **Temuan:** 18 run (9 tanpa Memori, 9 dengan Memori maksimal), semuanya menang S. Power-up dan Memori hanya
  menggeser skor rata-rata bot −1,7% sampai +6,4% (di dalam variasi antar-seed ±3,5%); efeknya terutama
  mempercepat stage (beberapa detik), bukan menaikkan skor.
- **Ambang rank** dihitung ulang dengan aturan lama (S/A/B = 85/60/35% rata-rata bot) dari 27 run:
  1-1 14.900/10.500/6.100 · 1-2 27.700/19.600/11.400 · 1-3 41.600/29.400/17.100 (perubahan ≤ 3,5%).
- **Penjaga:** `tests/unit/rankCalibration.test.ts` mengikat ambang ke data bot (dibuktikan dengan mutasi).
- **Belum diketahui:** persentase pemain manusia per rank, dan keseimbangan power-up terhadap kesulitan (bot hampir
  tidak pernah terkena damage). Itu hanya bisa dijawab playtest manusia.

## Batch 10 — Unlock karakter: Makrofag (2026-12-02)

GDD §3.5/§3.11: Makrofag terbuka setelah World 1 selesai. (Catatan: GDD mengaitkan unlock dengan Memori Imun,
tetapi tabel karakternya mengaitkan Makrofag dengan menyelesaikan World 1; yang dipakai di sini adalah syarat
stage — Memori Imun tetap untuk peningkatan permanen.)

### Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Data | `characters.json`: tiap sel punya `available`, `unlockStage`, bonus hati, radius, pengali gerak/jeda tembak, pola senjata (granula, sudut, jarak, damage); divalidasi | `src/data/characters.json`, `core/data/schema.ts` |
| Logika murni | `meetsUnlock`, `newlyUnlocked`, `isPlayable`, `BASE_CHARACTER` | `src/core/characters.ts` |
| Stat | `UpgradeState.stats(base, meta, character)`: sel mengalikan hasil akhir dan menentukan pola dasar senjata; upgrade menambah di atasnya | `core/upgrades.ts`, `scenes/Game.ts` |
| Unlock | Menang 1-3 → Makrofag masuk `unlockedCharacters`, diumumkan di layar hasil ("SEL BARU TERBUKA"); save lama yang sudah memenuhi syarat dibuka diam-diam di Pilih Sel | `Game.endRun`, `menus.ts`, `overlays.ts` |
| Pilih Sel | Daftar dari data, petunjuk cara membuka tiap sel terkunci, pratinjau (sprite, peran, senjata, kelebihan) yang mengikuti fokus | `scenes/menus.ts`, kamus id/en |

| | Neutrofil | **Makrofag** | Sel T |
|---|---|---|---|
| Status | dasar | terbuka setelah menang 1-3 | **belum tersedia** (World 2) |
| Hati | 3 | **4** | — |
| Gerak | 150 | **135** (×0,9) | — |
| Senjata | 1 granula, jarak 170 | **3 granula (22°), jarak 93** (×0,55) | — |
| Jeda tembak | 250 ms | **300 ms** (×1,2) | — |
| Tubuh (hitbox) | r 9 | **r 11** | — |

Sel yang belum tersedia atau id asing yang dikirim ke Game jatuh ke Neutrofil (tidak merusak game).

### Sprite: disetujui dan terpasang
Sprite Makrofag baru (32×32, 26 frame, 7 tag sama dengan Neutrofil): sel persik besar dengan inti berlekuk dan
vakuola, dibuat prosedural (`generate-props.ts`; animasi Neutrofil diekstrak ke fungsi bersama dan hasil Neutrofil
terbukti identik). QC otomatis 0 error, 0 peringatan. **Disetujui pengguna di chat** (2026-12-02) setelah
pratinjau `macrophage-floor.png` dan `macrophage-sheet.png`, lalu diintegrasikan ke `public/assets/sprites/`.
Badan pengganti berwarna (`CHARACTER_STANDIN_TINT`) dihapus; `CHARACTER_SPRITES` menunjuk sheet Makrofag (di game
dan pratinjau Pilih Sel). Mata memakai sheet mata Neutrofil. Test baru memastikan Makrofag memakai sprite sendiri,
tanpa tint (mutasi: kembali ke sprite Neutrofil → tertangkap).

### Tidak termasuk
- **Kemampuan aktif** (Fagositosis untuk Makrofag, NET Trap untuk Neutrofil): tombol `ability` ada tetapi belum
  terhubung ke apa pun; ini batch tersendiri.
- Sel T (butuh World 2), bunyi khusus, dan potret/ilustrasi sel di Ensiklopedia.

### Pemeriksaan
- `npm run check` lulus; unit test 181 → 193 (data, syarat, `newlyUnlocked`, stat per sel, upgrade di atas pola sel).
- `tests/e2e/characters.spec.ts`: 13 test — terkunci di awal + petunjuk, menang 1-3 membuka dan mengumumkan, menang
  stage lain/kalah tidak, tidak mengumumkan ulang, save lama dibuka diam-diam, memilih lewat keyboard + 4 hati dan
  stat, Neutrofil tidak berubah, sel tak tersedia jatuh ke Neutrofil, satu tembakan nyata (3 granula, jarak pendek
  vs 1 granula, jarak jauh), "Ulangi" mempertahankan sel, bahasa Inggris.
- **e2e penuh: 126/126 lulus** (113 + 14 baru, termasuk test sprite final).
- Mutasi sengaja (semua tertangkap): unlock tidak disimpan; syarat "stage mana pun"; stat sel tidak dipakai; bonus
  hati diabaikan; unlock save lama dihapus; sel tak tersedia boleh dimainkan; jarak tembak global.
- Bot dengan Makrofag: [laporan QA](qa/2026-12-02-bot-playtest-makrofag.md) — skor setara Neutrofil (−2,2%…+2,4%),
  stage 1-3 lebih lama; ambang rank tidak berubah (dikalibrasi dengan Neutrofil; test kalibrasi dibatasi ke data
  Neutrofil).

### Belum diuji / terbuka
- **Keseimbangan Makrofag belum dimainkan manusia** (semua angkanya tebakan beralasan).
- Layar Ensiklopedia tidak memuat entri sel pemain.
- Pesan "SEL BARU TERBUKA" hanya muncul saat menang; tidak ada notifikasi di peta.

## Batch 11 — Kemampuan aktif sel (2026-12-02)

Tombol Q / klik kanan / RB (sudah ada di `InputManager`, sebelumnya belum terhubung) kini menjalankan kemampuan sel.
Angka di `characters.json` → `ability`; logika murni di `src/core/abilities.ts`.

| Sel | Kemampuan | Cara kerja | Jeda |
|---|---|---|---|
| Neutrofil | **NET Trap** | Musuh dalam radius 70 px melambat ke 30% selama 3 detik (berwarna biru) | 10 dtk |
| Makrofag | **Fagositosis** | Menelan sampai 3 musuh kecil (HP ≤ 2, bukan penembak) di busur 140° sejauh 56 px di depan bidikan; skor/combo/drop berjalan normal; **pulih 1 hati bila ≥ 2 tertelan** | 8 dtk |

- Fagositosis **tidak terpakai (jeda tidak berjalan)** bila tidak ada mangsa. NET Trap selalu terpakai.
- Boss tidak diperlambat dan tidak bisa ditelan. Pemulihan tidak melebihi hati maksimum.
- GDD menulis "pulihkan ½ hati"; hati di game bilangan bulat, jadi diterjemahkan menjadi 1 hati untuk ≥ 2 mangsa.
- HUD: bilah kesiapan di sebelah bilah dash (biru = NET, persik = Fagositosis). Efek visual: cincin/kipas yang memudar
  sekali dalam 350 ms (bukan kedip). Pilih Sel menampilkan kemampuannya (id/en); tata letak pratinjau dirapikan.
- Bunyi memakai efek yang sudah ada (belum ada bunyi khusus).

### Pemeriksaan
- Unit test 193 → 206 (jeda, target busur/jangkauan/HP/urutan/batas, pemulihan, validasi data).
- `tests/e2e/abilities.spec.ts`: 6 test — NET (di dalam vs di luar radius, kecepatan 30%, jeda 10 dtk, habis setelah 3 dtk),
  Fagositosis (3 ditelan + pulih + skor, 1 ditelan tanpa pulih, tanpa mangsa tidak memakai jeda, tidak melebihi hati
  maksimum), sel tak tersedia tidak crash.
- Mutasi sengaja: faktor lambat diabaikan, tanpa batas radius, NET tanpa jeda, tanpa pemulihan, jeda terpakai tanpa mangsa,
  busur diabaikan — semua tertangkap. **Satu mutan tidak tertangkap e2e:** "penembak boleh ditelan", karena semua penembak
  saat ini berHP 3 sehingga sudah ditolak oleh batas HP (flag `edible` hanya terjaga oleh unit test).

### Belum diuji / terbuka
- **Keseimbangan** (radius, jeda, 3 mangsa, pulih 1 hati) tebakan; belum dimainkan manusia dan bot tidak memakai kemampuan.
- Kemampuan belum tampil di layar Jeda atau petunjuk kontrol dalam game (petunjuk "WASD mouse Space Esc" belum menyebut Q).

## Sisa Phase F
Sel T dan World 2.
