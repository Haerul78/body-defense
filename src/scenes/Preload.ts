import * as Phaser from 'phaser';
import { Palette, SceneKeys } from '../config/constants';
import { generatePlaceholderTextures } from '../gfx/placeholders';

/**
 * Memuat asset global. Phase A belum punya asset final; asset per organ akan dimuat
 * lewat asset pack JSON per scene (§6.10).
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
    // Asset global (font pixel, UI atlas, SFX UI) ditambahkan di Phase C/F.
  }

  create(): void {
    generatePlaceholderTextures(this);
    this.scene.start(SceneKeys.Title);
  }
}
