import * as Phaser from 'phaser';
import { Palette, SceneKeys } from '../config/constants';
import { registerAsepriteAnimations } from '../managers/AnimationRegistry';
import { setSpikeReport, type SpikeAnimReport } from '../debug';
import { addNote, addTitle, Button } from '../ui/Button';

/**
 * Pratinjau asset in-engine (dev). Phase A: spike verifikasi bahwa sheet + JSON format Aseprite
 * termuat lewat `load.aseprite` di Phaser 4.2.1 dan animasinya terdaftar dengan durasi yang benar.
 * Phase C: dipakai skill bd-asset-qc untuk preview tingkat 3 (A.4).
 */
export class AssetPreviewScene extends Phaser.Scene {
  static readonly SPIKE_KEY = 'spike_blob';

  constructor() {
    super(SceneKeys.AssetPreview);
  }

  preload(): void {
    const k = AssetPreviewScene.SPIKE_KEY;
    if (!this.textures.exists(k)) {
      this.load.aseprite(k, 'assets/spike/blob.png', 'assets/spike/blob.json');
    }
  }

  create(): void {
    addTitle(this, 'Asset Preview (spike)', 24);
    const key = AssetPreviewScene.SPIKE_KEY;
    const keys = registerAsepriteAnimations(this, key);
    const report: SpikeAnimReport[] = keys.flatMap((k) => {
      const a = this.anims.get(k);
      if (!a) return [];
      return [
        {
          key: k,
          frames: a.frames.length,
          durations: a.frames.map((f) => f.duration),
          repeat: a.repeat,
          yoyo: a.yoyo,
        },
      ];
    });
    setSpikeReport(this.game, { textureLoaded: this.textures.exists(key), animations: report });

    keys.forEach((k, i) => {
      const x = 160 + i * 160;
      this.add.sprite(x, 160, key).setScale(4).play(k);
      this.add.circle(x, 160, 2, 0xff00ff); // pivot
      addNote(this, k, 230).setX(x);
    });
    this.add
      .text(320, 270, `${keys.length} animasi terdaftar`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: Palette.accent,
      })
      .setOrigin(0.5);
    new Button(this, 320, 320, 'Kembali', () => this.scene.start(SceneKeys.Title));
  }
}
