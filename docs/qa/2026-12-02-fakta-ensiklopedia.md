# QA — Pemeriksaan fakta Ensiklopedia Patogen (2026-12-02)

Data: `src/data/codex.json`. Aturan dari GDD §3.12: tiap fakta punya sumber dan **direview sebelum rilis**.

## Cara memeriksa
Halaman sumber dibuka oleh agen pembaca web, lalu tiap pernyataan dicocokkan dengan kutipan aslinya.
Hanya pernyataan yang terbaca di halaman yang ditulis. Jenis sumber dibatasi lewat unit test
(`who.int`, `cdc.gov`, `nih.gov`, `medlineplus.gov`, `genome.gov`, `kemkes.go.id`, wajib https).

**Ini pemeriksaan teknis, bukan tinjauan tenaga medis.** Tinjauan manusia tetap perlu sebelum rilis publik.

## Fakta yang dipakai
| Entri | Fakta (ringkas) | Sumber & halaman | Kutipan pendukung (halaman asli) |
|---|---|---|---|
| Basil | Bakteri tampak seperti bola, batang, atau spiral | MedlinePlus, Bacterial Infections, 27 Sep 2024 | "they look like balls, rods, or spirals" |
| Basil | Antibiotik tidak bekerja melawan virus flu | CDC, Treatment of Flu, 2 Sep 2025 | "do not work against viruses, like influenza" |
| Basil | Cuci tangan dengan sabun dan air mengalir cara terbaik; 20 detik | CDC, Hand Hygiene FAQ, 14 Mar 2024 | "best way to get rid of germs in most situations"; "scrub for 20 seconds" |
| Kokus | Bakteri bisa berbentuk bola, batang, atau spiral | NHGRI, Bacteria (Talking Glossary) | "They can be spheres, they can be rods, or they can be spirals." |
| Kokus | Bakteri bisa berkembang biak dengan cepat di dalam tubuh | MedlinePlus, Bacterial Infections | "These bacteria can reproduce quickly in your body." |
| Kokus | Staph sering ada di kulit/hidung orang sehat, juga sering menyebabkan bisul | CDC, Seasonal Flu and Staph Infection, 14 Nov 2022 | "commonly carried on the skin or in the nose of healthy people"; "frequently cause skin infections, such as boils" |
| Influenza | Menyebar terutama lewat percikan saat batuk, bersin, berbicara | CDC, How Flu Spreads, 17 Sep 2024 | "spread mainly by droplets made when people with flu cough, sneeze, or talk" |
| Influenza | Paling menular tiga hari pertama sakit | CDC, How Flu Spreads | "most contagious during the first three days of their illness" |
| Influenza | Virus terus berubah; vaksin tiap musim untuk usia 6 bulan ke atas | CDC, Key Facts About Seasonal Flu Vaccine (diperbarui 1 Sep 2026) | "influenza viruses are constantly changing"; "everyone 6 months and older should get vaccinated annually" |
| Sepsis | Mengancam nyawa; reaksi tubuh merusak jaringan dan organ sendiri | WHO, Sepsis fact sheet, 3 Mei 2024 | "Sepsis is a life-threatening condition"; "The body's reaction causes damage to its own tissues and organs" |
| Sepsis | Penanganan dini sangat penting | WHO, Sepsis fact sheet | "are crucial to increase the likelihood of survival" |
| Sepsis | Mencegah infeksi: cuci tangan, olah makanan aman, hindari air kotor, vaksin | WHO, Sepsis fact sheet | "The best way to reduce the risk of sepsis is to avoid infections." + daftar Prevention |

## Catatan kehati-hatian
- Anjuran vaksin flu di Ensiklopedia ditulis "anjuran untuk Amerika Serikat": halaman CDC menyebut
  rekomendasi itu berlaku di AS.
- Kalimat staph disesuaikan: halaman CDC **tidak** menyebut staph "sering tidak menimbulkan masalah"
  (hanya bahwa ia dibawa orang sehat dan sering menyebabkan infeksi kulit).
- Halaman "Key Facts About Seasonal Flu Vaccine" memuat catatan "updates forthcoming"; periksa lagi
  sebelum rilis.
- Tahun di UI ("CDC (2025)") adalah tahun halaman sumber, bukan tahun fakta itu ditemukan.

## Pernyataan yang DIBUANG karena tidak terverifikasi
| Pernyataan | Alasan |
|---|---|
| Bakteri berkembang biak dengan pembelahan biner | Halaman NCBI menolak akses otomatis; sumber lain tidak menyebutnya |
| Staphylococcus tumbuh berkelompok seperti anggur | Idem |
| Istilah kokus/basil sebagai nama bentuk | Tidak muncul di halaman yang terbaca; UI hanya memakai "bola/batang/spiral" |
| "Bakteri tubuh ±10× sel manusia" | Ada di dua halaman, tetapi angka ini diperdebatkan; tidak dipakai |

## Perlu ditinjau manusia sebelum rilis
- Seluruh teks Indonesia (parafrase dari sumber berbahasa Inggris).
- Kecocokan tingkat bahasa dengan pemain pelajar SMP-mahasiswa.
- Sumber berbahasa Indonesia (mis. Kemenkes RI) belum ditambahkan; daftar domain sudah mengizinkannya.
