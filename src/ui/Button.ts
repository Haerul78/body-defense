import * as Phaser from 'phaser';
import { Palette } from '../config/constants';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
}

/**
 * Tombol placeholder (sebelum UI kit pixel art Phase F).
 * `name` diisi agar mudah dicari oleh test e2e lewat debug API.
 */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    super(scene, x, y);
    const w = opts.width ?? 140;
    const h = opts.height ?? 22;
    this.bg = scene.add.rectangle(0, 0, w, h, Palette.panel).setStrokeStyle(1, 0x5fd3c4, 0.6);
    this.label = scene.add
      .text(0, 0, text, {
        fontFamily: 'monospace',
        fontSize: `${opts.fontSize ?? 12}px`,
        color: Palette.text,
      })
      .setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setName(`btn:${text}`);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.bg.setFillStyle(Palette.panelHover))
      .on('pointerout', () => this.bg.setFillStyle(Palette.panel))
      .on('pointerup', () => onClick());
    scene.add.existing(this);
  }
}

export function addTitle(scene: Phaser.Scene, text: string, y = 36): Phaser.GameObjects.Text {
  return scene.add
    .text(scene.scale.width / 2, y, text, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: Palette.accent,
    })
    .setOrigin(0.5);
}

export function addNote(scene: Phaser.Scene, text: string, y: number): Phaser.GameObjects.Text {
  return scene.add
    .text(scene.scale.width / 2, y, text, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: Palette.textDim,
      align: 'center',
    })
    .setOrigin(0.5);
}

/** Menyusun tombol vertikal di tengah layar. */
export function buttonColumn(
  scene: Phaser.Scene,
  startY: number,
  items: [string, () => void][],
  gap = 28,
): Button[] {
  return items.map(
    ([label, fn], i) => new Button(scene, scene.scale.width / 2, startY + i * gap, label, fn),
  );
}
