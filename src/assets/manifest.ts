import type * as Phaser from 'phaser';
import type { BossKind, CharacterId, EnemyKind, PickupKind } from '../core/data/schema';

/**
 * Daftar asset final yang sudah lolos siklus QC & disetujui (docs/assets/status.json: integrated).
 * Disalin ke public/assets oleh `node tools/assets/integrate.ts integrate`.
 */
export const FONT_FAMILY = 'PressStart2P';

/** Sprite tiap musuh. */
export const SPRITES = {
  bacil: 'enemy_bacil',
  coccus: 'enemy_coccus',
  influenza: 'enemy_influenza',
  spore: 'enemy_spore',
  splitter: 'enemy_splitter',
} as const satisfies Record<EnemyKind, string>;

export const PLAYER = { body: 'char_neutrophil', eye: 'char_neutrophil_eye' } as const;

/** Sprite tiap sel imun. Mata memakai satu sheet bersama. */
export const CHARACTER_SPRITES: Record<CharacterId, { body: string; eye: string }> = {
  neutrophil: PLAYER,
  macrophage: { body: 'char_macrophage', eye: PLAYER.eye },
  tcell: { body: 'char_tcell', eye: PLAYER.eye },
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

export const BOSS_SHEETS = {
  sepsis: 'boss_sepsis',
  influenzaPrime: 'boss_influenza_prime',
} as const satisfies Record<BossKind, string>;

/** Sprite ilustrasi tiap entri Ensiklopedia. */
export const ENTRY_SPRITE: Record<EnemyKind | BossKind, string> = { ...SPRITES, ...BOSS_SHEETS };

/** Arena World 1: peta Tiled, tileset, dan sel darah merah dekoratif. */
export const VESSEL_ARENA = {
  map: 'map_world1_vessel',
  tiles: 'tiles_world1_vessel',
  rbc: 'deco_rbc',
} as const;

/** Arena World 2: lantai dan dinding paru-paru; sel darah merah dekoratifnya sama. */
export const LUNG_ARENA = {
  map: 'map_world2_lung',
  tiles: 'tiles_world2_lung',
  rbc: VESSEL_ARENA.rbc,
} as const;

/** Arena yang dipakai stage di world tertentu; world yang belum punya arena sendiri memakai World 1. */
export function arenaFor(world: number): typeof VESSEL_ARENA | typeof LUNG_ARENA {
  return world === 2 ? LUNG_ARENA : VESSEL_ARENA;
}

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
  ...new Set(Object.values(SPRITES)),
  ...new Set(Object.values(CHARACTER_SPRITES).flatMap((c) => [c.body, c.eye])),
  ...Object.values(PROJECTILES),
  ...Object.values(PICKUPS),
  TELEGRAPH,
  VESSEL_ARENA.rbc,
  ...new Set(Object.values(BOSS_SHEETS)),
];

export function loadCoreAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const key of ALL_SHEETS) {
    load.aseprite(key, `assets/sprites/${key}.png`, `assets/sprites/${key}.json`);
  }
  for (const arena of [VESSEL_ARENA, LUNG_ARENA]) {
    load.image(arena.tiles, `assets/tiles/${arena.tiles}.png`);
    load.tilemapTiledJSON(arena.map, `assets/tiles/${arena.tiles}.tmj`);
  }
  for (const key of Object.values(UI)) load.image(key, `assets/ui/${key}.png`);
  load.font(FONT_FAMILY, 'assets/fonts/PressStart2P-Regular.ttf', 'truetype');
}
