# QA — Bot playtest World 1 dengan boss & arus (2026-12-01)

Perintah: `npm run playtest:bot`. 3 stage × 3 seed, Chromium headless, berurutan (11,2 menit).
Pembanding: [laporan sebelumnya](2026-12-01-bot-playtest.md) (3 wave per stage, tanpa boss dan arus).

## Perubahan pada bot
Selain perilaku lama, bot sekarang:
- membidik boss bila tidak ada musuh dalam 90 px;
- menjauhi boss (<90 px dari tepi tubuhnya) dan dash bila jaraknya <20 px;
- menyamping dari garis boss–pemain saat telegraf dash dan saat boss menerjang.

Bot tetap **lebih unggul dari manusia** (bidikan sempurna, tahu posisi semua peluru). Hasil ini batas atas
kemampuan, bukan gambaran pemain baru.

## Hasil
| Stage | Seed | Menang | Skor | Combo terbaik | Durasi | Damage | FPS min |
|---|---|---|---|---|---|---|---|
| 1-1 | 1101 | ✅ | 17.700 | 19 | 50 s | 0 | 58 |
| 1-1 | 2101 | ✅ | 17.800 | 19 | 49 s | 0 | 58 |
| 1-1 | 3101 | ✅ | 17.750 | 19 | 49 s | 0 | 58 |
| 1-2 | 1102 | ✅ | 34.500 | 29 | 63 s | 0 | 57 |
| 1-2 | 2102 | ✅ | 33.650 | 29 | 63 s | 0 | 58 |
| 1-2 | 3102 | ✅ | 33.000 | 54 | 64 s | 0 | 57 |
| 1-3 | 1103 | ✅ | 49.700 | 68 | 110 s | 1 | 58 |
| 1-3 | 2103 | ✅ | 45.950 | 32 | 111 s | 2 | 57 |
| 1-3 | 3103 | ✅ | 51.500 | 68 | 110 s | 0 | 58 |

Pertarungan boss (1-3): ketiga seed mencapai fase 3 dan menang dalam 39–40 detik. Hati yang hilang selama
boss: 1 / 0 / 0. Tidak ada softlock.

## Perbandingan dengan sebelumnya
| Stage | Durasi lama | Durasi sekarang | Rata-rata skor lama | Rata-rata skor sekarang |
|---|---|---|---|---|
| 1-1 | 34–38 s | 49–50 s | 11.533 | 17.750 |
| 1-2 | 44–46 s | 63–64 s | 21.867 | 33.717 |
| 1-3 | 53–57 s | 110–111 s | 32.117 | 49.050 |

## Kalibrasi rank (diterapkan, usulan R1)
S = 85%, A = 60%, B = 35% dari rata-rata skor bot, dibulatkan ke ratusan. Nilainya di `src/data/stages.json`.

| Stage | S | A | B |
|---|---|---|---|
| 1-1 | 15.100 | 10.700 | 6.200 |
| 1-2 | 28.700 | 20.200 | 11.800 |
| 1-3 | 41.700 | 29.400 | 17.200 |

Rank pada log run ini (semua S) masih dihitung dengan ambang lama. Ambang baru belum diuji pemain manusia.
Bila wave atau skor boss berubah, jalankan ulang bot dan hitung ulang.

## Yang belum bisa disimpulkan
- **Kesulitan boss untuk manusia.** Target GDD (boss dikalahkan dalam 2–4 percobaan) hanya bisa dinilai lewat
  playtest manusia. Pakai tombol dev **Tes Boss** di layar Title.
- **Pembaruan 2026-12-02:** pengguna sudah melawan boss dan menilainya sudah cukup bagus.
- **Durasi stage.** 49–111 detik untuk bot masih di bawah target GDD 3–6 menit, walaupun sudah lebih panjang.
