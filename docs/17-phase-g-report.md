# Laporan Phase G — World 2 (Paru-paru)

Tanggal: 2026-12-02. Cakupan: tiga stage (2-1, 2-2, 2-3), mekanik napas dan lendir, dua musuh baru, boss Influenza Prime,
Sel T (terbuka setelah 2-3), peta multi-world, Ensiklopedia bersumber, kamus Indonesia/Inggris.

## Yang dibuat
| Bagian | Isi | File |
|---|---|---|
| Stage | 2-1 (lendir), 2-2 (napas + lendir + Spora Jamur), 2-3 (boss, napas + lendir); 4 wave tiap stage | `src/data/stages.json` |
| **Napas** | Siklus tenang → peringatan (banner "NAPAS DALAM!") → tarik napas (menarik ke tengah) → embus (mendorong keluar), naik-turun bertahap; memengaruhi pemain, musuh (×0,7) dan item (×0,8); tidak memengaruhi peluru atau turret | `core/breath.ts`, `Game.ts` |
| **Lendir** | Genangan yang memperlambat pemain ×0,55 dan musuh ×0,7 | `core/mucus.ts`, `Game.ts` |
| **Spora Jamur** | Turret diam yang menembak ke pemain tiap 2,6 dtk; **layu sendiri setelah 28 dtk** (tanpa skor) | `Enemy.ts` (`turret`, `lifetimeMs`) |
| **Virus Pembelah** | Mengejar; saat mati membelah jadi 2 kokus (tidak berantai; "skip wave" dan debug tidak membelah) | `Game.onEnemyKilled`, `splitInto` |
| **Influenza Prime** | Boss 160 HP, 3 fase: peluru **spiral** berputar, memanggil Virus Pembelah, dash + spiral padat + cincin | `core/boss.ts` (serangan `spiral`), `gameplay.json` |
| **Sel T** | Terbuka setelah menang 2-3; granula kuat (damage ×1,5) menembus 1 musuh, jangkauan ×1,15; **Perforin**: tembakan terisi (damage ×4, tembus 8, jarak ×1,6, jeda 12 dtk) | `characters.json`, `Game.fireCharged` |
| Peta | Tab "< World 1" / "World 2 >" (nonaktif sampai ada stage terbuka di sana), world awal mengikuti progres; layar hasil menyebut "World N selesai!" | `scenes/menus.ts`, `overlays.ts`, `core/progress.ts` |
| Ensiklopedia | 3 entri baru bersumber (CDC, MedlinePlus, NHGRI, WHO), id + en; daftar jadi 7 entri (tata letak dirapatkan) | `codex.json`, `codex.en.json` |

Fakta Ensiklopedia dicocokkan ke halaman sumber lewat subagen pembaca web sebelum ditulis. Pernyataan yang **tidak** didukung
dibuang: "satu sel yang terinfeksi dapat menghasilkan banyak virus baru" dan perbandingan ukuran virus-bakteri (tidak ada
di halaman mana pun yang dibaca); pernyataan jamur dilunakkan menjadi "beberapa jamur …".

## Sprite dan lantai: menunggu persetujuan
Lima asset baru (semua prosedural, palet Resurrect 64, QC otomatis **0 error, 0 peringatan**, status `previewed`):
`enemy_spore`, `enemy_splitter`, `char_tcell`, `boss_influenza_prime`, `tiles_world2_lung` (lantai paru-paru memakai tileset
yang sama dengan pembuluh darah, dinding diwarnai merah muda; lantai tetap gelap agar aktor terbaca, kontras terendah 3,10:1).
Pratinjau: `art-source/preview/world2-floor.png` dan `world2-<id>.png`. **Belum di `public/assets/`**; sementara game memakai:
sheet musuh/boss lama yang diwarnai (`ENEMY_STANDIN_TINT`, `BOSS_STANDIN_TINT`), badan Neutrofil biru untuk Sel T
(`CHARACTER_STANDIN_TINT`), dan semburat merah muda di atas lantai pembuluh darah. Musik dan bunyi: memakai yang ada
(belum ada musik World 2, bunyi mati musuh baru meminjam bunyi musuh lama).

## Temuan selama pengerjaan
- **Turret menahan wave terakhir tanpa akhir.** Bot macet 5 menit di 2-3 (wave 4 hanya tersisa 6 Spora Jamur yang tidak
  dihampiri). Diperbaiki dengan umur terbatas (28 dtk) + test (mutasi: tanpa layu → gagal).
- Sprite pembelah awalnya menyentuh tepi frame dan tidak menutup hitbox (Q12 68%); sprite diperbesar, hitbox 9 → 8. Boss:
  loop idle tidak mulus (spin setengah jarak duri) → satu jarak duri penuh. Lantai paru pertama terlalu terang
  (kontras aktor 2,2:1 < 3:1) → lantai dikembalikan gelap.
- Skor World 2 ≈ 2,3× World 1 karena pembelahan menambah jumlah kill dan combo.

## Kalibrasi rank (bot, 9 run, tanpa Memori)
| Stage | Skor bot | Rata-rata | S / A / B (85/60/35%) |
|---|---|---|---|
| 2-1 | 40.590 · 40.550 · 41.040 | 40.727 | 34.600 / 24.400 / 14.300 |
| 2-2 | 60.980 · 57.840 · 55.350 | 58.057 | 49.300 / 34.800 / 20.300 |
| 2-3 | 90.330 · 87.460 · 99.310 | 92.367 | 78.500 / 55.400 / 32.300 |

Semua menang S; durasi 56–60 / 75–85 / 103–158 dtk; boss 15–53 dtk; damage 0–1 hati; FPS min 58. Data:
`docs/qa/data/bot-playtest-2026-12-02-world2.jsonl`. Hanya 3 run per stage (World 1 punya 27), jadi ambang ini kasar.

## Pemeriksaan
- `npm run check`: unit test 206 → 234 (napas, lendir, world, data, boss spiral, umur spora, Sel T, kamus).
- **e2e penuh: 145/145 lulus** (127 sebelumnya + 14 baru + 4 test sprite/pembaruan lain).
- `tests/e2e/world2.spec.ts`: 14 test — peta + tab, alur hasil (1-3 dan 2-3), napas (3 fase + stage tanpa napas + banner),
  lendir (pemain dan musuh), Spora Jamur (diam, menembak, tidak terdorong napas, layu), Virus Pembelah (tepat 2 kokus di titik
  matinya, tidak berantai), boss (spiral bertahap, tumbang → entri + Sel T), Sel T dan Perforin.
- Test lama yang mengasumsikan hanya World 1 (Ensiklopedia 4 entri, "World 2 segera hadir", Sel T terkunci, Kembali di
  Ensiklopedia) diperbarui.
- Mutasi sengaja (semua tertangkap): tanda napas terbalik; lendir tidak memperlambat pemain/musuh; tidak membelah; turret
  ikut terdorong napas; Perforin tanpa tembus; spiral keluar sekaligus; spora tidak layu. Dua mutasi awal tidak mengenai
  kode karena Prettier mengubah barisnya, dan satu test (pembelahan) ternyata lolos tanpa fitur — dua-duanya diperbaiki.

## Belum diuji / terbuka
- **Keseimbangan World 2 belum dimainkan manusia.** Bot hampir tidak terkena damage, jadi tidak mengukur tingkat kesulitan
  napas, spiral, atau Spora Jamur; ambang rank dari 3 run per stage.
- Napas hanya mengubah gerak; tidak ada efek visual rumit (cincin redup) dan belum ada bunyi napas.
- Tidak ada musik World 2; lantai/aktor final menunggu persetujuan sprite.
- Perforin dan kemampuan lain memakai bunyi yang ada; Sel T belum punya entri sendiri di Ensiklopedia.
- Fakta Ensiklopedia baru belum ditinjau tenaga medis.
