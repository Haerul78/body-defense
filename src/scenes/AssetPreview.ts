import * as Phaser from 'phaser';
import { Palette, SceneKeys } from '../config/constants';
import { registerAsepriteAnimations } from '../managers/AnimationRegistry';
import { setSpikeReport, type SpikeAnimReport } from '../debug';
import { addNote, addTitle, Button } from '../ui/Button';

/** Sheet + JSON format Aseprite yang ingin dipratinjau. Path relatif terhadap `public/`. */
export interface PreviewAsset {
  key: string;
  png: string;
  json: string;
}

export const SPIKE_BLOB: PreviewAsset = {
  key: 'spike_blob',
  png: 'assets/spike/blob.png',
  json: 'assets/spike/blob.json',
};

/**
 * Pratinjau asset in-engine (dev) memakai loader yang sama dengan game.
 * Phase A: spike `load.aseprite` di Phaser 4.2.1 (fixture sintetis & .pxo asli dari Pixelorama).
 * Phase C: dipakai skill bd-asset-qc untuk preview tingkat 3 (addendum A.4).
 * Data scene opsional: `{ asset: PreviewAsset }` (default: fixture spike).
 */
export class AssetPreviewScene extends Phaser.Scene {
  private asset: PreviewAsset = SPIKE_BLOB;

  constructor() {
    super(SceneKeys.AssetPreview);
  }

  init(data: { asset?: PreviewAsset }): void {
    this.asset = data.asset ?? SPIKE_BLOB;
  }

  preload(): void {
    const { key, png, json } = this.asset;
    if (!this.textures.exists(key)) this.load.aseprite(key, png, json);
  }

  create(): void {
    const { key } = this.asset;
    addTitle(this, `Asset Preview: ${key}`, 24);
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

    const gap = Math.min(160, 560 / Math.max(1, keys.length));
    const startX = 320 - (gap * (keys.length - 1)) / 2;
    keys.forEach((k, i) => {
      const x = startX + i * gap;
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
