import * as Phaser from 'phaser';
import { ALL_SHEETS, BOSS_SHEETS, loadCoreAssets, LOOP_TAGS } from '../assets/manifest';
import { Palette, SceneKeys } from '../config/constants';
import { registerAsepriteAnimations } from '../managers/AnimationRegistry';
import { ensureBossPlaceholder } from '../world/bossPlaceholder';

/**
 * Memuat asset global: sprite (atlas format Aseprite), UI 9-slice, font pixel.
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
    for (const key of ALL_SHEETS) registerAsepriteAnimations(this, key, { loopTags: LOOP_TAGS });
    for (const key of Object.values(BOSS_SHEETS)) ensureBossPlaceholder(this, key);
    this.scene.start(SceneKeys.Title);
  }
}
