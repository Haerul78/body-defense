import type * as Phaser from 'phaser';
import type { BossKind, CharacterId, EnemyKind, PickupKind } from '../core/data/schema';

/**
 * Daftar asset final yang sudah lolos siklus QC & disetujui (docs/assets/status.json: integrated).
 * Disalin ke public/assets oleh `node tools/assets/integrate.ts integrate`.
 */
export const FONT_FAMILY = 'PressStart2P';

export const SPRITES = {
  bacil: 'enemy_bacil',
  coccus: 'enemy_coccus',
  influenza: 'enemy_influenza',
} as const satisfies Record<EnemyKind, string>;

export const PLAYER = { body: 'char_neutrophil', eye: 'char_neutrophil_eye' } as const;

/**
 * Sprite tiap sel imun. Makrofag belum punya sprite sendiri (menunggu persetujuan pengguna):
 * sementara memakai badan Neutrofil yang diwarnai (`CHARACTER_STANDIN_TINT`). Sel T belum bisa dimainkan.
 */
export const CHARACTER_SPRITES: Record<CharacterId, { body: string; eye: string }> = {
  neutrophil: PLAYER,
  macrophage: PLAYER,
  tcell: PLAYER,
};

/** Warna badan pengganti (0xRRGGBB); sel yang tidak terdaftar memakai warna aslinya. */
export const CHARACTER_STANDIN_TINT: Partial<Record<CharacterId, number>> = {
  macrophage: 0xfca790,
};

export const PROJECTILES = { player: 'proj_player', enemy: 'proj_enemy' } as const;

export const PICKUPS = {
  sayur: 'pickup_sayur',
  barbel: 'pickup_barbel',
  vitaminC: 'pickup_vitamin_c',
  antibody: 'pickup_antibody',
  fever: 'pickup_fever',
} as const satisfies Record<PickupKind, string>;

export const TELEGRAPH = 'fx_telegraph';

export const BOSS_SHEETS = { sepsis: 'boss_sepsis' } as const satisfies Record<BossKind, string>;

/** Sprite ilustrasi tiap entri Ensiklopedia. */
export const ENTRY_SPRITE: Record<EnemyKind | BossKind, string> = { ...SPRITES, ...BOSS_SHEETS };

/** Arena World 1: peta Tiled, tileset, dan sel darah merah dekoratif. */
export const VESSEL_ARENA = {
  map: 'map_world1_vessel',
  tiles: 'tiles_world1_vessel',
  rbc: 'deco_rbc',
} as const;

/** Tag animasi yang diputar berulang; tag lain diputar sekali. */
export const LOOP_TAGS: readonly string[] = ['idle', 'move', 'fly', 'pulse', 'telegraph'];

/** Musuh yang matanya menghadap arah gerak (sprite di-flip saat bergerak ke kiri). */
export const FACES_MOVEMENT: ReadonlySet<EnemyKind> = new Set(['bacil']);

export const UI = {
  button: 'ui_button',
  buttonHover: 'ui_button_hover',
  buttonPressed: 'ui_button_pressed',
  buttonDisabled: 'ui_button_disabled',
  panel: 'ui_panel',
} as const;

/** Inset 9-slice (kiri, kanan, atas, bawah) — sama dengan public/assets/ui/ui.json. */
export const NINE_SLICE = {
  button: [3, 3, 3, 4],
  buttonPressed: [3, 3, 3, 1],
  panel: [3, 3, 3, 3],
} as const;

/** Semua sheet format Aseprite yang dimuat saat Preload. */
export const ALL_SHEETS: readonly string[] = [
  ...Object.values(SPRITES),
  ...Object.values(PLAYER),
  ...Object.values(PROJECTILES),
  ...Object.values(PICKUPS),
  TELEGRAPH,
  VESSEL_ARENA.rbc,
  ...Object.values(BOSS_SHEETS),
];

export function loadCoreAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const key of ALL_SHEETS) {
    load.aseprite(key, `assets/sprites/${key}.png`, `assets/sprites/${key}.json`);
  }
  load.image(VESSEL_ARENA.tiles, `assets/tiles/${VESSEL_ARENA.tiles}.png`);
  load.tilemapTiledJSON(VESSEL_ARENA.map, `assets/tiles/${VESSEL_ARENA.tiles}.tmj`);
  for (const key of Object.values(UI)) load.image(key, `assets/ui/${key}.png`);
  load.font(FONT_FAMILY, 'assets/fonts/PressStart2P-Regular.ttf', 'truetype');
}
