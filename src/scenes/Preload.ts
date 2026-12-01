import * as Phaser from 'phaser';
import { loadCoreAssets, SPRITES } from '../assets/manifest';
import { Palette, SceneKeys } from '../config/constants';
import { generatePlaceholderTextures } from '../gfx/placeholders';
import { registerAsepriteAnimations } from '../managers/AnimationRegistry';

/**
 * Memuat asset global: sprite musuh (atlas format Aseprite), UI 9-slice, font pixel.
 * Asset per organ akan dimuat lewat asset pack per scene (§6.10) saat World 2+ ada.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Preload);
  }

  preload(): void {
    const { width, height } = this.scale;
    const barW = 200;
    const frame = this.add
      .rectangle(width / 2, height / 2, barW + 4, 10)
      .setStrokeStyle(1, 0x5fd3c4);
    const bar = this.add
      .rectangle(width / 2 - barW / 2, height / 2, 0, 6, 0x5fd3c4)
      .setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => (bar.width = barW * p));
    this.load.once('complete', () => {
      frame.destroy();
      bar.destroy();
    });
    this.cameras.main.setBackgroundColor(Palette.background);
    loadCoreAssets(this.load);
  }

  create(): void {
    for (const key of Object.values(SPRITES)) registerAsepriteAnimations(this, key);
    // Placeholder untuk asset yang belum diproduksi (pemain, peluru, item, telegraf).
    generatePlaceholderTextures(this);
    this.scene.start(SceneKeys.Title);
  }
}
