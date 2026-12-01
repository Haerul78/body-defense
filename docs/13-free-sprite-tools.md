# Body Defense — Riset generator sprite pixel GRATIS (2026-12-01)

> Diminta pengguna sebagai jawaban keputusan anggaran §2.6. Data ★/aktivitas lewat `gh api`, lisensi model lewat API HuggingFace.
> Mesin pengguna: RTX 4050 Laptop **6 GB VRAM**, RAM 16 GB, D: 88 GB kosong. ❓ = belum terverifikasi. Belum ada yang dipasang.

## Kandidat utama
| Tool | Fungsi | ★ / aktivitas | Lisensi | Otomasi | Cocok untuk |
|---|---|---|---|---|---|
| [skulitom/Pixelbolt](https://github.com/skulitom/Pixelbolt) | Resep JSON (palet terkunci, grid, operasi) → PNG/sheet/GIF + metadata atlas; simulasi fluida deterministik (ledakan, asap, lendir) | 155 / 2026-12-01 (baru, 2026-09) | MIT | CLI, MCP, skill Claude Code (README) | VFX, musuh blob, pickup |
| [zfedoran/pixel-sprite-generator](https://github.com/zfedoran/pixel-sprite-generator) (+ port TS [ArtBIT](https://github.com/ArtBIT/pixel-sprite-generator)) | Algoritma Bollinger: sprite acak dari mask + simetri, seed deterministik | 629 / 2021 (algoritma stabil) | MIT | Library JS/TS | Varian bakteri/virus (mask bulat/batang/berduri) |
| [abidoo22/Pixelorama-MCP](https://github.com/abidoo22/Pixelorama-MCP) | MCP menggambar langsung di Pixelorama → `.pxo` | 51 / 2026-11-25 | MIT | MCP (contoh Claude Desktop; Claude Code ❓) | Player & animasi; langsung ke konverter kita. ⚠ punya tool `eval_gdscript` |
| [Gamezxz/pixel-art-studio](https://github.com/Gamezxz/pixel-art-studio) | Skill Python+Pillow: primitif pixel-perfect, palette lock, ramp, dither, outline; JSON kompatibel Aseprite | 131 / 2026-07 | MIT | Skill agen | Menggambar sprite via skrip |
| [LucasJRamos/spritekiln](https://github.com/LucasJRamos/spritekiln) | Model 3D prosedural (YAML) → sprite 8 arah | 193 / 2026-11 | MIT | CLI, MCP (README) | Boss besar / rotasi 8 arah |
| [leejet/stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | AI lokal via CLI (SD1.5/SDXL/Z-Image/FLUX.2-klein, LoRA) tanpa env Python | 8.170 / 2026-11-30 | MIT | CLI + server | Konsep & boss 96–128 px |
| PublicPrompts/All-In-One-Pixel-Model (HF) | Model pixel art SD1.5 (~2 GB, muat 6 GB) | — | CreativeML OpenRAIL-M (komersial boleh dengan batasan penggunaan) | via sd.cpp | Konsep/boss |
| Kenney [Pixel UI Pack](https://kenney.nl/assets/pixel-ui-pack) | 750 elemen UI pixel | — | **CC0** | — | Tombol, panel (recolor ke Resurrect 64) |
| [vladimirgamalyan/fontbm](https://github.com/vladimirgamalyan/fontbm) | TTF → BMFont (CLI) | 307 / 2026-07 | MIT | CLI | Font pixel untuk `BitmapText` |

**Dihindari:** PixelArtRedmond 1.5 (flag Civitai "Rent" — menjual output tampaknya tidak diizinkan), Comfy-Org/PixelDiT (non-komersial), MaartenGr/Sprite-Generator (tanpa lisensi), Pixel Composer (binari berbayar), Wan 2.2 14B / AnimateDiff (tidak realistis di 6 GB, flicker), tool yang butuh API berbayar (agent-sprite-forge, spritecast, pixel-studio).

## Rekomendasi pipeline gratis
| Asset | Pendekatan |
|---|---|
| Bakteri, kokus, virus (16–32 px) | **Prosedural**: generator TS di repo (algoritma Bollinger, mask per bentuk, seed, palet R64) atau resep Pixelbolt; animasi idle/move/spawn/death dari skrip (squash-stretch, wobble, pecah) |
| Player 32×32 + mata 8 arah | Pixelorama (manual/MCP) atau skrip; layer mata = pupil digeser ±1–2 px (algoritmik) |
| Boss 96–128 px | AI lokal (sd.cpp + SD1.5 pixel) untuk konsep → cleanup (proper-pixel-art/PixelOE) → remap R64 → polish; alternatif spritekiln |
| Tile organ 16×16 | Tekstur prosedural (noise organik) + template autotile |
| UI & font | Kenney Pixel UI (CC0) di-recolor + font OFL (mis. Press Start 2P) → fontbm |
| VFX, proyektil, pickup | Pixelbolt (fluida) / skrip |

Layanan berbayar (PixelLab, Retro Diffusion) tetap pilihan pengguna, tetapi disimpan sebagai cadangan untuk asset yang gagal dibuat gratis.

## Risiko
- Banyak repo baru (2026) dengan sedikit bintang → review kode sebelum dijalankan; `eval_gdscript` di Pixelorama-MCP.
- AI untuk 16–32 px menghasilkan grid palsu & frame tidak konsisten → AI hanya untuk ukuran besar/konsep.
- Lisensi LoRA kadang menyesatkan → hanya model dengan lisensi terbaca jelas; catat di ledger.
- Laptop 6 GB/16 GB: model ≥ 4B berisiko kehabisan memori & throttling.
