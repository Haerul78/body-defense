import * as Phaser from 'phaser';
import { FONT_FAMILY } from '../assets/manifest';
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

  constructor() {
    super(SceneKeys.AssetPreview);
  }

  init(data: PreviewData): void {
    this.assets = data.assets ?? (data.asset ? [data.asset] : [SPIKE_BLOB]);
    this.showUi = data.ui === true;
  }

  preload(): void {
    for (const a of this.assets) {
      if (!this.textures.exists(a.key)) this.load.aseprite(a.key, a.png, a.json);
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
}
