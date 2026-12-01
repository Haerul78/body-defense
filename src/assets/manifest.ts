import type * as Phaser from 'phaser';
import type { EnemyKind } from '../core/data/schema';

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

export function loadCoreAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const key of Object.values(SPRITES)) {
    load.aseprite(key, `assets/sprites/${key}.png`, `assets/sprites/${key}.json`);
  }
  for (const key of Object.values(UI)) load.image(key, `assets/ui/${key}.png`);
  load.font(FONT_FAMILY, 'assets/fonts/PressStart2P-Regular.ttf', 'truetype');
}
