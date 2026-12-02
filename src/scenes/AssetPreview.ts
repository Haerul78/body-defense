import * as Phaser from 'phaser';
import {
  FONT_FAMILY,
  PICKUPS,
  PLAYER,
  PROJECTILES,
  SPRITES,
  TELEGRAPH,
  VESSEL_ARENA,
} from '../assets/manifest';
import { MUSIC_KEYS, SFX, type SfxKey } from '../core/audioMix';
import { eyeFrame } from '../core/playerAnim';
import { services } from '../managers/services';
import { TextColor, textStyle } from '../ui/theme';
import { createVesselArena } from '../world/vesselArena';
import { Palette, SceneKeys } from '../config/constants';
import { registerAsepriteAnimations } from '../managers/AnimationRegistry';
import { setSpikeReport, type SpikeAnimReport } from '../debug';
import { addNote, addTitle, Button } from '../ui/Button';

/** Sheet + JSON format Aseprite yang ingin dipratinjau. Path relatif terhadap root server. */
export interface PreviewAsset {
  key: string;
  png: string;
  json: string;
}

export interface PreviewData {
  /** Satu asset (kompatibel dengan test spike). */
  asset?: PreviewAsset;
  /** Beberapa asset: tiap asset satu baris, semua tag diputar berdampingan. */
  assets?: PreviewAsset[];
  /** Tampilkan demo UI (panel, tombol, font) dari folder `art-source/ui` (khusus dev). */
  ui?: boolean;
  /** Grid semua animasi + arena mini seukuran game (mata mengikuti mouse, klik menembak). */
  sandbox?: boolean;
  /** Arena penuh memakai lantai pratinjau + aktor final, untuk menilai keterbacaan. */
  floor?: boolean;
  /** Boss di atas arena final, memutar tiap animasi bergantian. */
  boss?: boolean;
  /** Dengan `floor`: lantai paru-paru dan aktor World 2 (menunggu persetujuan). */
  lung?: boolean;
  /** Papan tombol untuk mendengar SFX & musik (butuh `?audio=preview`). */
  audio?: boolean;
}

export const SPIKE_BLOB: PreviewAsset = {
  key: 'spike_blob',
  png: 'assets/spike/blob.png',
  json: 'assets/spike/blob.json',
};

/** Asset pilot Phase C (sebelum disetujui: dibaca dari art-source lewat dev server). */
export const PILOT_ENEMIES: PreviewAsset[] = ['enemy_bacil', 'enemy_coccus', 'enemy_influenza'].map(
  (id) => ({
    key: `preview_${id}`,
    png: `art-source/sprites/${id}/export/${id}.png`,
    json: `art-source/sprites/${id}/export/${id}.json`,
  }),
);

/** Batch kedua: pemain, mata, peluru, item, telegraf (menunggu persetujuan). */
export const PILOT_PROPS: PreviewAsset[] = [
  'char_neutrophil',
  'char_neutrophil_eye',
  'proj_player',
  'proj_enemy',
  'pickup_sayur',
  'pickup_barbel',
  'fx_telegraph',
].map((id) => ({
  key: `preview_${id}`,
  png: `art-source/sprites/${id}/export/${id}.png`,
  json: `art-source/sprites/${id}/export/${id}.json`,
}));

/** Power-up sementara (menunggu persetujuan): dibaca dari art-source lewat dev server. */
export const PILOT_POWERUPS: PreviewAsset[] = [
  'pickup_vitamin_c',
  'pickup_antibody',
  'pickup_fever',
].map((id) => ({
  key: `preview_${id}`,
  png: `art-source/sprites/${id}/export/${id}.png`,
  json: `art-source/sprites/${id}/export/${id}.json`,
}));

/** Sel imun baru (menunggu persetujuan): dibaca dari art-source lewat dev server. */
export const PILOT_CHARACTERS: PreviewAsset[] = ['char_macrophage'].map((id) => ({
  key: `preview_${id}`,
  png: `art-source/sprites/${id}/export/${id}.png`,
  json: `art-source/sprites/${id}/export/${id}.json`,
}));

/** Aktor World 2 (menunggu persetujuan): dibaca dari art-source lewat dev server. */
export const PILOT_WORLD2: PreviewAsset[] = [
  'enemy_spore',
  'enemy_splitter',
  'char_tcell',
  'boss_influenza_prime',
].map((id) => ({
  key: `preview_${id}`,
  png: `art-source/sprites/${id}/export/${id}.png`,
  json: `art-source/sprites/${id}/export/${id}.json`,
}));

/** Lantai paru-paru World 2 (menunggu persetujuan). */
export const PILOT_LUNG = {
  map: 'preview_lung_map',
  tiles: 'preview_lung_tiles',
  rbc: 'preview_deco_rbc',
} as const;
const LUNG_DIR = 'art-source/tiles/tiles_world2_lung/export/tiles_world2_lung';

/** Lantai World 1 (sebelum disetujui: dibaca dari art-source lewat dev server). */
export const PILOT_FLOOR = {
  map: 'preview_vessel_map',
  tiles: 'preview_vessel_tiles',
  rbc: 'preview_deco_rbc',
} as const;
const FLOOR_DIR = 'art-source/tiles/tiles_world1_vessel/export/tiles_world1_vessel';
const RBC_DIR = 'art-source/sprites/deco_rbc/export/deco_rbc';

const BOSS_KEY = 'preview_boss_sepsis';
const BOSS_DIR = 'art-source/sprites/boss_sepsis/export/boss_sepsis';
const BOSS_TAGS = ['spawn', 'idle', 'move', 'telegraph', 'attack', 'transition', 'death'] as const;

const UI_KEYS = [
  'ui_button',
  'ui_button_hover',
  'ui_button_pressed',
  'ui_button_disabled',
  'ui_panel',
];
const FONT = FONT_FAMILY;

/**
 * Pratinjau asset in-engine (preview tingkat 3, addendum A.4) memakai loader yang sama dengan game.
 */
export class AssetPreviewScene extends Phaser.Scene {
  private assets: PreviewAsset[] = [SPIKE_BLOB];
  private showUi = false;
  private sandbox = false;
  private floor = false;
  private bossMode = false;
  private lung = false;
  private audioBoard = false;

  constructor() {
    super(SceneKeys.AssetPreview);
  }

  init(data: PreviewData): void {
    this.assets = data.assets ?? (data.asset ? [data.asset] : [SPIKE_BLOB]);
    this.showUi = data.ui === true;
    this.sandbox = data.sandbox === true;
    this.floor = data.floor === true;
    this.bossMode = data.boss === true;
    this.lung = data.lung === true;
    this.audioBoard = data.audio === true;
    if (this.floor || this.bossMode || this.audioBoard) this.assets = [];
  }

  preload(): void {
    // Arena mini butuh musuh yang sudah final sebagai pembanding ukuran (dimuat oleh Preload).
    for (const a of this.assets) {
      if (!this.textures.exists(a.key)) this.load.aseprite(a.key, a.png, a.json);
    }
    if (this.floor) {
      for (const a of [...PILOT_POWERUPS, ...PILOT_CHARACTERS]) {
        if (!this.textures.exists(a.key)) this.load.aseprite(a.key, a.png, a.json);
      }
    }
    if (this.floor && this.lung) {
      for (const a of PILOT_WORLD2) {
        if (!this.textures.exists(a.key)) this.load.aseprite(a.key, a.png, a.json);
      }
      if (!this.textures.exists(PILOT_LUNG.tiles)) {
        this.load.image(PILOT_LUNG.tiles, `${LUNG_DIR}.png`);
        this.load.tilemapTiledJSON(PILOT_LUNG.map, `${LUNG_DIR}.tmj`);
      }
    }
    if (this.floor && !this.textures.exists(PILOT_FLOOR.tiles)) {
      this.load.image(PILOT_FLOOR.tiles, `${FLOOR_DIR}.png`);
      this.load.tilemapTiledJSON(PILOT_FLOOR.map, `${FLOOR_DIR}.tmj`);
      this.load.aseprite(PILOT_FLOOR.rbc, `${RBC_DIR}.png`, `${RBC_DIR}.json`);
    }
    if (this.bossMode && !this.textures.exists(BOSS_KEY)) {
      this.load.aseprite(BOSS_KEY, `${BOSS_DIR}.png`, `${BOSS_DIR}.json`);
    }
    if (this.sandbox) {
      this.load.font(FONT, 'assets/fonts/PressStart2P-Regular.ttf', 'truetype');
    }
    if (this.showUi) {
      for (const k of UI_KEYS) {
        if (!this.textures.exists(`preview_${k}`))
          this.load.image(`preview_${k}`, `art-source/ui/export/${k}.png`);
      }
      this.load.font(FONT, 'art-source/vendor/press-start-2p/PressStart2P-Regular.ttf', 'truetype');
    }
  }

  create(): void {
    // Mode audio tidak butuh sprite; layar lain tidak membawa musik menu.
    if (this.audioBoard) {
      this.buildAudioBoard();
      return;
    }
    services(this).audio.stopMusic();
    if (this.bossMode) {
      this.buildBossDemo();
      return;
    }
    if (this.floor) {
      this.buildFloorDemo();
      return;
    }
    if (this.sandbox) {
      this.buildSandbox();
      return;
    }
    const single = this.assets.length === 1 && !this.showUi;
    if (single) addTitle(this, `Asset Preview: ${this.assets[0]!.key}`, 24);
    else
      this.add.text(12, 8, 'PILOT ASSET - PRATINJAU', {
        fontFamily: FONT,
        fontSize: '8px',
        color: Palette.accent,
      });

    const report: SpikeAnimReport[] = [];
    this.assets.forEach((asset, row) => {
      const keys = registerAsepriteAnimations(this, asset.key);
      for (const k of keys) {
        const a = this.anims.get(k);
        if (a) {
          report.push({
            key: k,
            frames: a.frames.length,
            durations: a.frames.map((f) => f.duration),
            repeat: a.repeat,
            yoyo: a.yoyo,
          });
        }
      }
      if (single) {
        const gap = Math.min(160, 560 / Math.max(1, keys.length));
        const startX = 320 - (gap * (keys.length - 1)) / 2;
        keys.forEach((k, i) => {
          const x = startX + i * gap;
          this.add.sprite(x, 160, asset.key).setScale(4).play({ key: k, repeat: -1 });
          this.add.circle(x, 160, 2, 0xff00ff); // pivot
          addNote(this, k, 230).setX(x);
        });
      } else {
        // Baris per musuh di atas latar pembuluh darah; semua tag diputar berulang.
        const y = 52 + row * 72;
        this.add.rectangle(170, y, 330, 64, 0x3d1220).setStrokeStyle(1, 0x7a2a3a);
        keys.forEach((k, i) => {
          const x = 30 + i * 64;
          this.add
            .sprite(x + 8, y - 6, asset.key)
            .setScale(2)
            .play({ key: k, repeat: -1, repeatDelay: 300 });
          this.add
            .text(x + 8, y + 24, k.split('_').pop()!, {
              fontFamily: FONT,
              fontSize: '8px',
              color: Palette.textDim,
            })
            .setOrigin(0.5, 0);
        });
      }
    });
    setSpikeReport(this.game, {
      textureLoaded: this.assets.every((a) => this.textures.exists(a.key)),
      animations: report,
    });

    if (this.showUi) this.buildUiDemo();

    new Button(this, single ? 320 : 170, single ? 320 : 300 + 32, 'Kembali', () =>
      this.scene.start(SceneKeys.Title),
    );
  }

  /** Boss seukuran game di arena final, dengan pemain & kokus sebagai pembanding ukuran. */
  private buildBossDemo(): void {
    const keys = registerAsepriteAnimations(this, BOSS_KEY, {
      loopTags: ['idle', 'move', 'telegraph'],
    });
    createVesselArena(this, VESSEL_ARENA);
    setSpikeReport(this.game, {
      textureLoaded: this.textures.exists(BOSS_KEY),
      animations: keys.map((k) => {
        const a = this.anims.get(k)!;
        return {
          key: k,
          frames: a.frames.length,
          durations: a.frames.map((f) => f.duration),
          repeat: a.repeat,
          yoyo: a.yoyo,
        };
      }),
    });
    const boss = this.add.sprite(300, 170, BOSS_KEY, '0').setDepth(2.5);
    this.add.sprite(450, 215, PLAYER.body, '0').setDepth(3).play(`${PLAYER.body}_idle`);
    this.add.image(445, 213, PLAYER.eye, '4').setDepth(4);
    this.add.sprite(160, 225, SPRITES.coccus, '0').setDepth(2).play(`${SPRITES.coccus}_move`);
    const label = this.add
      .text(300, 250, '', textStyle(16, TextColor.body))
      .setOrigin(0.5)
      .setStroke('#2e222f', 3)
      .setDepth(10);
    let index = 0;
    const next = (): void => {
      const tag = BOSS_TAGS[index % BOSS_TAGS.length]!;
      index++;
      label.setText(tag);
      boss.play(`${BOSS_KEY}_${tag}`);
      this.time.delayedCall(tag === 'idle' || tag === 'move' ? 2600 : 1800, next);
    };
    next();
    new Button(this, 580, 40, 'Kembali', () => this.scene.start(SceneKeys.Title), {
      width: 84,
    }).setDepth(10);
  }

  /** Tampilan persis seperti arena game, dengan aktor final di atas lantai pratinjau. */
  private buildFloorDemo(): void {
    registerAsepriteAnimations(this, PILOT_FLOOR.rbc);
    createVesselArena(
      this,
      this.lung ? { ...PILOT_FLOOR, ...PILOT_LUNG, rbc: PILOT_FLOOR.rbc } : PILOT_FLOOR,
    );
    setSpikeReport(this.game, {
      textureLoaded: this.textures.exists(PILOT_FLOOR.tiles),
      animations: [],
    });

    const loop = (x: number, y: number, key: string, tag: string) =>
      this.add
        .sprite(x, y, key, '0')
        .setDepth(2)
        .play({ key: `${key}_${tag}`, repeat: -1 });
    const player = loop(320, 180, PLAYER.body, 'idle').setDepth(3);
    const eye = this.add.sprite(325, 180, PLAYER.eye, '0').setDepth(4);
    loop(130, 96, SPRITES.bacil, 'move');
    loop(212, 268, SPRITES.bacil, 'move').setFlipX(true);
    for (const [x, y] of [
      [96, 200],
      [110, 214],
      [92, 224],
      [470, 286],
    ] as const) {
      loop(x, y, SPRITES.coccus, 'move');
    }
    loop(500, 100, SPRITES.influenza, 'move');
    loop(560, 220, SPRITES.influenza, 'idle');
    loop(250, 180, PICKUPS.sayur, 'idle');
    loop(398, 214, PICKUPS.barbel, 'idle');
    // Power-up sementara baru (menunggu persetujuan), berdampingan dengan item lama.
    // Makrofag (menunggu persetujuan) di samping Neutrofil, untuk membandingkan ukuran dan warna.
    for (const a of PILOT_CHARACTERS) {
      registerAsepriteAnimations(this, a.key);
      loop(400, 180, a.key, 'idle').setDepth(3);
      this.add.sprite(405, 180, PLAYER.eye, '0').setDepth(4);
      loop(480, 130, a.key, 'move').setDepth(3);
    }
    PILOT_POWERUPS.forEach((a, i) => {
      registerAsepriteAnimations(this, a.key);
      loop(270 + i * 26, 232, a.key, 'idle');
    });
    loop(30, 130, TELEGRAPH, 'pulse');
    loop(360, 30, TELEGRAPH, 'pulse');
    if (this.lung) {
      for (const a of PILOT_WORLD2) registerAsepriteAnimations(this, a.key);
      const [spore, splitter, tcell, boss] = PILOT_WORLD2.map((a) => a.key) as [
        string,
        string,
        string,
        string,
      ];
      loop(120, 110, spore, 'idle');
      loop(200, 260, spore, 'idle');
      loop(560, 120, splitter, 'move');
      loop(520, 250, splitter, 'move').setFlipX(true);
      loop(250, 150, tcell, 'idle').setDepth(3);
      this.add.sprite(255, 150, PLAYER.eye, '0').setDepth(4);
      loop(430, 170, boss, 'idle').setDepth(2.5);
    }
    for (const [x, y, tx, ty] of [
      [480, 108, 340, 172],
      [545, 224, 410, 196],
    ] as const) {
      const shot = loop(x, y, PROJECTILES.enemy, 'fly');
      this.tweens.add({ targets: shot, x: tx, y: ty, duration: 1300, repeat: -1 });
    }

    const aim = new Phaser.Math.Vector2(1, 0);
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      aim.set(ptr.worldX - player.x, ptr.worldY - player.y);
      if (aim.lengthSq() === 0) return;
      aim.normalize();
      eye
        .setFrame(String(eyeFrame(aim.x, aim.y)))
        .setPosition(player.x + aim.x * 5, player.y + aim.y * 5);
    });
    this.input.on('pointerdown', () => {
      const shot = loop(player.x + aim.x * 10, player.y + aim.y * 10, PROJECTILES.player, 'fly');
      this.tweens.add({
        targets: shot,
        x: shot.x + aim.x * 170,
        y: shot.y + aim.y * 170,
        duration: 470,
        onComplete: () => shot.destroy(),
      });
    });

    this.add
      .text(320, 356, 'PRATINJAU LANTAI | mouse bidik, klik tembak', textStyle(8, TextColor.body))
      .setOrigin(0.5, 1)
      .setStroke('#2e222f', 3)
      .setDepth(10);
    new Button(this, 580, 40, 'Kembali', () => this.scene.start(SceneKeys.Title), {
      width: 84,
    }).setDepth(10);
  }

  private buildSandbox(): void {
    const report: SpikeAnimReport[] = [];
    const cells: { texture: string; anim: string; label: string }[] = [];
    for (const asset of this.assets) {
      const keys = registerAsepriteAnimations(this, asset.key);
      const short = asset.key.replace(/^preview_(char_|proj_|pickup_|fx_)?/, '');
      for (const k of keys) {
        const a = this.anims.get(k);
        if (!a) continue;
        report.push({
          key: k,
          frames: a.frames.length,
          durations: a.frames.map((f) => f.duration),
          repeat: a.repeat,
          yoyo: a.yoyo,
        });
        const tag = k.slice(asset.key.length + 1);
        const isPlayer = asset.key === 'preview_char_neutrophil';
        const names: Record<string, string> = {
          neutrophil_eye: 'mata',
          player: 'peluru',
          enemy: 'p.musuh',
          telegraph: 'telegraf',
        };
        cells.push({
          texture: asset.key,
          anim: k,
          label: isPlayer ? tag : (names[short] ?? short),
        });
      }
    }
    setSpikeReport(this.game, {
      textureLoaded: this.assets.every((a) => this.textures.exists(a.key)),
      animations: report,
    });

    const label = (x: number, y: number, text: string) =>
      this.add
        .text(x, y, text, { fontFamily: FONT, fontSize: '8px', color: Palette.textDim })
        .setOrigin(0.5, 0);

    cells.forEach((c, i) => {
      const x = 50 + (i % 7) * 90;
      const y = 40 + Math.floor(i / 7) * 82;
      const sprite = this.add.sprite(x, y, c.texture, '0');
      sprite.setScale(c.texture === 'preview_char_neutrophil' ? 2 : 3);
      // Mata: 8 arah diputar pelan agar tiap arah terlihat.
      sprite.play({
        key: c.anim,
        repeat: -1,
        repeatDelay: 300,
        timeScale: c.label === 'mata' ? 0.3 : 1,
      });
      label(x, y + 34, c.label);
    });

    this.buildArenaDemo();
    new Button(this, 590, 342, 'Kembali', () => this.scene.start(SceneKeys.Title), { width: 84 });
  }

  /** Arena mini pada skala 1:1 dengan game. */
  private buildArenaDemo(): void {
    this.add.rectangle(320, 256, 620, 136, 0x3d1220).setStrokeStyle(1, 0x7a2a3a);
    this.add.text(16, 330, 'Gerakkan mouse: mata mengikuti. Klik: tembak.', {
      fontFamily: FONT,
      fontSize: '8px',
      color: Palette.accent,
    });
    const loop = (x: number, y: number, key: string, tag: string) =>
      this.add.sprite(x, y, key, '0').play({ key: `${key}_${tag}`, repeat: -1 });

    const player = loop(320, 256, 'preview_char_neutrophil', 'idle');
    const eye = this.add.sprite(325, 256, 'preview_char_neutrophil_eye', '0');
    loop(120, 230, 'enemy_bacil', 'move');
    loop(180, 296, 'enemy_coccus', 'move');
    loop(520, 228, 'enemy_influenza', 'move');
    loop(240, 262, 'preview_pickup_sayur', 'idle');
    loop(400, 262, 'preview_pickup_barbel', 'idle');
    loop(70, 292, 'preview_fx_telegraph', 'pulse');
    loop(580, 290, 'preview_fx_telegraph', 'pulse');
    const enemyShot = loop(500, 232, 'preview_proj_enemy', 'fly');
    this.tweens.add({ targets: enemyShot, x: 352, y: 252, duration: 1300, repeat: -1 });

    const aim = new Phaser.Math.Vector2(1, 0);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      aim.set(p.worldX - player.x, p.worldY - player.y);
      if (aim.lengthSq() === 0) return;
      aim.normalize();
      const dir = (Math.round(Math.atan2(aim.y, aim.x) / (Math.PI / 4)) + 8) % 8;
      eye.setFrame(String(dir)).setPosition(player.x + aim.x * 5, player.y + aim.y * 5);
    });
    this.input.on('pointerdown', () => {
      player.play('preview_char_neutrophil_attack').chain('preview_char_neutrophil_idle');
      const shot = loop(player.x + aim.x * 10, player.y + aim.y * 10, 'preview_proj_player', 'fly');
      this.tweens.add({
        targets: shot,
        x: shot.x + aim.x * 170,
        y: shot.y + aim.y * 170,
        duration: 470,
        onComplete: () => shot.destroy(),
      });
    });
  }

  private buildUiDemo(): void {
    const px = 490;
    this.add.nineslice(px, 170, 'preview_ui_panel', undefined, 270, 250, 3, 3, 3, 3);
    this.add
      .text(px, 62, 'BODY DEFENSE', { fontFamily: FONT, fontSize: '16px', color: '#8ff8e2' })
      .setOrigin(0.5);
    this.add
      .text(px, 84, 'Pilih menu', { fontFamily: FONT, fontSize: '8px', color: '#c7dcd0' })
      .setOrigin(0.5);
    const button = (y: number, label: string, enabled = true): void => {
      const base = enabled ? 'preview_ui_button' : 'preview_ui_button_disabled';
      const bg = this.add.nineslice(px, y, base, undefined, 160, 26, 3, 3, 3, 4);
      const t = this.add
        .text(px, y - 1, label, {
          fontFamily: FONT,
          fontSize: '8px',
          color: enabled ? '#2e222f' : '#9babb2',
        })
        .setOrigin(0.5);
      if (!enabled) return;
      bg.setInteractive({ useHandCursor: true })
        .on('pointerover', () => bg.setTexture('preview_ui_button_hover'))
        .on('pointerout', () => {
          bg.setTexture('preview_ui_button');
          t.setY(y - 1);
        })
        .on('pointerdown', () => {
          bg.setTexture('preview_ui_button_pressed');
          t.setY(y + 1);
        })
        .on('pointerup', () => {
          bg.setTexture('preview_ui_button_hover');
          t.setY(y - 1);
        });
    };
    button(118, 'MAIN');
    button(150, 'ENSIKLOPEDIA');
    button(182, 'PENGATURAN');
    button(214, 'TERKUNCI', false);
    this.add
      .text(px, 262, 'Arahkan & klik tombol\nuntuk melihat hover/tekan', {
        fontFamily: FONT,
        fontSize: '8px',
        color: '#7f708a',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5);
  }

  private buildAudioBoard(): void {
    const { audio } = services(this);
    addTitle(this, 'Dengar Audio', 22);
    audio.stopMusic();
    const keys = Object.keys(SFX) as SfxKey[];
    const missing = [...keys, ...MUSIC_KEYS].filter((k) => !this.cache.audio.exists(k));
    if (missing.length > 0) {
      addNote(this, 'Audio belum dimuat.\nBuka server dev dengan ?audio=preview', 170);
    }
    keys.forEach((key, i) => {
      const x = 86 + (i % 4) * 156;
      const y = 52 + Math.floor(i / 4) * 27;
      new Button(this, x, y, key.replace('sfx_', ''), () => audio.playSfx(key), {
        width: 150,
        silent: true,
      });
    });
    addNote(this, 'Musik diputar berulang. Klik lagu lain untuk berpindah.', 248);
    MUSIC_KEYS.forEach((key, i) => {
      new Button(this, 86 + i * 156, 270, key.replace('music_', ''), () => audio.playMusic(key), {
        width: 150,
        silent: true,
      });
    });
    new Button(this, 554, 270, 'Stop', () => audio.stopMusic(), { width: 150, silent: true });
    new Button(this, 320, 320, 'Kembali', () => this.scene.start(SceneKeys.Title));
  }
}
