import type * as Phaser from 'phaser';
import { FONT_FAMILY, NINE_SLICE, UI } from '../assets/manifest';

/** Warna teks UI (Resurrect 64). */
export const TextColor = {
  body: '#c7dcd0',
  dim: '#9babb2',
  muted: '#7f708a',
  accent: '#8ff8e2',
  dark: '#2e222f',
  gold: '#fbff86',
  danger: '#e83b3b',
} as const;

/**
 * Gaya teks pixel. Press Start 2P dirancang untuk kelipatan 8 px, jadi ukuran dibatasi 8/16/24
 * agar glyph tetap tajam di resolusi logis 640x360.
 */
export function textStyle(
  size: 8 | 16 | 24 = 8,
  color: string = TextColor.body,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT_FAMILY, fontSize: `${size}px`, color, ...extra };
}

/** Panel 9-slice (Kenney Pixel UI, diwarnai ulang). */
export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.NineSlice {
  const [l, r, t, b] = NINE_SLICE.panel;
  return scene.add.nineslice(x, y, UI.panel, undefined, width, height, l, r, t, b);
}
