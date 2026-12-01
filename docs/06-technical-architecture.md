# Body Defense — 6. Technical Architecture

> Bagian dari dokumen pra-produksi Body Defense (Phase 2, 2026-12-01). Indeks di [README.md](README.md). Bila ada perbedaan, [10-addendum-a.md](10-addendum-a.md) yang berlaku.


### 6.1 Stack
**Phaser 4.2.1** (dikunci) · TypeScript `strict` · Vite (versi terbaru saat scaffold) · Arcade Physics · ESLint + Prettier ·
idb-keyval · Vitest (logika murni) · Playwright + Playwright MCP · deploy statis (itch.io HTML5 / GitHub Pages).
Scaffold dari `phaserjs/template-vite-ts` lalu dinaikkan dari Phaser 4.0.0 ke 4.2.1.

### 6.2 Pola arsitektur
**OOP entity + komposisi ringan + system data-driven**, bukan ECS penuh.
Alasan: jumlah entitas < 400, Arcade Physics Group sudah menyediakan pooling & collision; ECS (bitecs dsb.) menambah
kompleksitas tanpa kebutuhan performa nyata, dan arsitektur OOP yang rapi lebih bernilai untuk portofolio (memperbaiki
anti-pattern god class versi lama). Logika gameplay murni (wave, combo, damage, save) dipisah dari Phaser agar bisa diuji.

### 6.3 Scene
`Boot` (config, scale) → `Preload` (asset pack + progress bar, registrasi animasi) → `Title` → `CharacterSelect` →
`WorldMap` → `Game` + `HUD` (paralel) ⇄ `UpgradePick` / `Pause` (overlay, `scene.pause`) → `Result` · `Codex` · `Settings`.
Komunikasi Game ↔ HUD lewat **EventBus bertipe** (bukan referensi langsung).

### 6.4 Entity & system
- `Entity` (base, extends `Phaser.Physics.Arcade.Sprite`): `hp`, `takeDamage()`, `die()`, `reset()` untuk pooling.
- `Player`, `Enemy` (abstrak) → `Bacil`, `Coccus`, `InfluenzaVirus`, …; `Boss` (abstrak, **state machine fase**) → `SepsisColony`.
- Komponen kecil yang dipasang: `Health`, `Weapon` (cadence, pola peluru), `Steering` (seek + separasi), `Flash`, `DropTable`.
- System: `WaveSystem`, `SpawnSystem` (titik tepi + radius aman), `CombatSystem` (overlap handler), `ComboScoreSystem`, `UpgradeSystem`, `PickupSystem`, `EnvironmentSystem` (arus/napas/asam).

### 6.5 Input
`InputManager` memetakan perangkat → aksi abstrak (`moveVec`, `aimVec`, `fire`, `dash`, `ability`, `pause`); keyboard+mouse dan Gamepad API Phaser; aim gamepad dengan stik kanan + aim assist ringan; remap tombol P2.

### 6.6 Animasi
Atlas Aseprite-format JSON dimuat di `Preload`; `AnimationRegistry` membuat animasi dari frame tag dengan konvensi `<key>_<tag>`; entitas hanya memanggil `playAnim('move')`. Efek procedural (squash/stretch, wobble, hit-flash) via tween / tint / **Filters Phaser 4** (bukan postFX/pipeline Phaser 3).

### 6.7 Physics & collision
Arcade Physics, body **lingkaran**. Grup: `playerBullets`, `enemyBullets`, `enemies`, `pickups`, `walls`.
Overlap: playerBullets×enemies, enemyBullets×player, player×enemies (damage + i-frame), player×pickups (magnet radius).
Collider: entitas×walls, enemies×enemies (atau separasi steering). Gerak berbasis `delta` (memperbaiki loop tanpa delta-time). Satu titik damage boss (memperbaiki bug damage ganda).

### 6.8 Object pooling
Semua peluru, musuh, partikel, damage number memakai `Group` dengan `maxSize` + `get()`/`setActive(false)`; tidak ada `new` saat gameplay.

### 6.9 Audio
`AudioManager` di atas Phaser Sound: bus musik/SFX, volume tersimpan, unlock audio setelah input pertama (kebijakan autoplay browser), batas instance per SFX, variasi pitch ringan, crossfade musik antar scene. Format OGG + M4A/MP3 fallback. Spatial: hanya stereo pan berdasarkan posisi X (cukup untuk arena 1 layar).

### 6.10 Asset loading
Phaser **asset pack JSON** per kelompok (boot, ui, world1, …) → hanya memuat organ yang dimainkan. Atlas ≤ 2048², PNG dioptimasi. Manifest diverifikasi skrip (setiap key di kode ada file-nya).

### 6.11 Save/load & state
- `GameSession` (state satu run: skor, combo, upgrade, wave) — hidup di registry scene Game.
- `SaveData` (persisten: progres stage, rank, Memori Imun, unlock, Ensiklopedia, pengaturan) — `SaveManager` dengan `version` + migrasi, disimpan di **IndexedDB via idb-keyval** (fallback `localStorage`, lalu in-memory bila diblokir), ekspor/impor JSON (P2).

### 6.12 UI/HUD
UI dibangun di resolusi logis yang sama (bitmap font pixel, panel 9-slice). Komponen UI sendiri yang ringan (`Button`, `Panel`, `Bar`, `Dialog`); `phaser4-rex-plugins` (rexUI) hanya bila komponen sendiri terbukti tidak cukup (mis. daftar scroll Ensiklopedia).

### 6.13 Responsive scaling
640×360, `Scale.FIT` + `autoCenter`, `roundPixels`, opsi "integer scaling" di Pengaturan, fullscreen API. Menyelesaikan masalah jendela 1200×1000 terpotong di laptop scaling 125%. Mobile/touch: P3 (twin-stick virtual).

### 6.14 Performa
Target 60 FPS di laptop kelas menengah & Chromebook; ukuran unduhan awal < 10 MB. Pooling, atlas, tidak ada alokasi per frame di loop panas, batas partikel, pause saat tab tidak aktif, profil dengan Chrome Performance + overlay FPS debug.

### 6.15 Struktur direktori (rencana)
```
[folder project]\
├─ docs/                 # GDD, art bible, TDR, roadmap (dari dokumen ini)
├─ .claude/skills/       # skill project (setelah desain §2 disetujui)
├─ public/assets/        # atlas/, audio/, fonts/, packs/*.json
├─ art-source/           # file .aseprite/.ase, referensi, palette (tidak ikut build)
├─ tools/                # skrip validasi sprite, packing atlas, normalisasi audio
├─ src/
│  ├─ main.ts            # config Phaser
│  ├─ scenes/            # Boot, Preload, Title, ..., Game, HUD, Pause, Result
│  ├─ entities/          # Entity, Player, enemies/, bosses/, Bullet, Pickup
│  ├─ components/        # Health, Weapon, Steering, Flash, DropTable
│  ├─ systems/           # Wave, Spawn, Combat, ComboScore, Upgrade, Environment
│  ├─ managers/          # Input, Audio, Save, AnimationRegistry, EventBus
│  ├─ ui/                # Button, Panel, Bar, Dialog, HUD widgets
│  ├─ data/              # enemies.json, stages/*.json, upgrades.json, facts.json, i18n/
│  ├─ core/              # logika murni (tanpa Phaser) — diuji Vitest
│  └─ types/
├─ tests/                # unit (vitest) + e2e (playwright)
├─ index.html  vite.config.ts  tsconfig.json  package.json
```

### 6.16 Mapping Java Swing → Phaser
| Java lama | Lokasi | Phaser baru | Catatan |
|---|---|---|---|
| `Main` (JFrame + menu) | `Main.java` | `main.ts` + `Boot` + `Title` scene | |
| `BackgroundPanel` scroll diagonal | `BackgroundPanel.java` | `TileSprite` + `tilePositionX/Y` | Tanpa Timer bocor |
| `ShowLevel` | `ShowLevel.java` | `WorldMap` scene | Stage terkunci berurutan |
| `Gameplay` loop `Timer(15)` | `Gameplay.java:81, 431` | `Game.update(time, delta)` | Berbasis delta |
| Input WASD / mouse | `:630-671` | `InputManager` | + gamepad, tembakan instan |
| Rotasi ke kursor | `:451-458` | layer mata 8 arah (`Phaser.Math.Angle`) | |
| `shootBullet` arah kursor | `:608-628` | `Weapon.fire()` dari pool `playerBullets` | |
| `Bullet` range 300 px | `Bullet.java` | `Bullet` pooled + lifespan | |
| Musuh mengejar sumbu X/Y | `:482-488` | `Steering.seek` ternormalisasi + separasi | Memperbaiki diagonal lebih cepat |
| Spawn `stage×5` acak | `:110-118` | `WaveSystem` + `SpawnSystem` (data JSON) | Radius aman |
| Drop sayur/barbel ke 4 musuh | `:120-138, 517-521` | `DropTable` per musuh | Tetap ada di semua cara mati |
| Item sayur +1 HP / barbel shield | `:556-567` | `Pickup` + `PickupSystem` | |
| Hati HUD | `:212-223` | `HUD` scene | |
| Pulse scale musuh | `:469-480` | tween yoyo / animasi idle | |
| Boss stage 3 HP 30 | `:577-581` | `SepsisColony` (state machine 3 fase) | Satu jalur damage |
| Pause dialog | `:260-325` | `Pause` overlay scene | |
| End screen menang/kalah | `:327-428` | `Result` scene | + skor, rank, fakta |
| Wrap-around tepi layar | `:440-449` | Dinding arena | Perubahan disengaja (lihat §3.4) |
