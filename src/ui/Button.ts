import * as Phaser from 'phaser';
import { NINE_SLICE, UI } from '../assets/manifest';
import { services } from '../managers/services';
import { addPanel, TextColor, textStyle } from './theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  /** Tanpa bunyi klik (aksinya sudah membunyikan sesuatu sendiri). */
  silent?: boolean;
}

/**
 * Tombol 9-slice (Kenney Pixel UI, diwarnai ulang ke Resurrect 64) dengan state normal / hover /
 * ditekan / nonaktif. `name` = `btn:<label>` agar mudah dicari test e2e lewat debug API.
 */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.NineSlice;
  readonly label: Phaser.GameObjects.Text;
  private enabled = true;
  private pressed = false;
  private readonly focusFrame: Phaser.GameObjects.Rectangle;
  private readonly onClick: () => void;
  private readonly silent: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    super(scene, x, y);
    const w = opts.width ?? 144;
    const h = opts.height ?? 22;
    const [l, r, t, b] = NINE_SLICE.button;
    this.bg = scene.add.nineslice(0, 0, UI.button, undefined, w, h, l, r, t, b);
    this.label = scene.add.text(0, -1, text, textStyle(8, TextColor.dark)).setOrigin(0.5);
    // Bingkai fokus (keyboard/gamepad/mouse); dinyalakan oleh MenuNav.
    this.focusFrame = scene.add
      .rectangle(0, 0, w + 6, h + 6)
      .setStrokeStyle(2, 0xf9c22b)
      .setFillStyle()
      .setVisible(false);
    this.add([this.bg, this.label, this.focusFrame]);
    this.onClick = onClick;
    this.silent = opts.silent === true;
    this.setName(`btn:${text}`);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.enabled && this.setLook(UI.buttonHover, -1))
      .on('pointerout', () => {
        this.pressed = false;
        if (this.enabled) this.setLook(UI.button, -1);
      })
      .on('pointerdown', () => {
        if (!this.enabled) return;
        this.pressed = true;
        this.setLook(UI.buttonPressed, 1);
      })
      .on('pointerup', () => {
        // Melepas tombol mouse yang ditekan di tempat lain (mis. sedang menembak) bukan klik.
        if (!this.enabled || !this.pressed) return;
        this.pressed = false;
        this.setLook(UI.buttonHover, -1);
        this.activate();
      });
    scene.add.existing(this);
  }

  private setLook(texture: string, labelY: number): void {
    this.bg.setTexture(texture);
    this.label.setY(labelY);
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Aksi tombol (klik mouse, Enter, atau A pada gamepad); false bila nonaktif. */
  activate(): boolean {
    if (!this.enabled) return false;
    if (!this.silent) services(this.scene).audio.playSfx('sfx_ui_click');
    this.onClick();
    return true;
  }

  setFocused(on: boolean): this {
    this.focusFrame.setVisible(on);
    return this;
  }

  /** Tombol nonaktif tetap terlihat (mis. stage terkunci) tetapi tidak bisa diklik. */
  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.setLook(enabled ? UI.button : UI.buttonDisabled, -1);
    this.label.setColor(enabled ? TextColor.dark : TextColor.dim);
    if (this.input) this.input.cursor = enabled ? 'pointer' : 'default';
    return this;
  }
}

export function addTitle(scene: Phaser.Scene, text: string, y = 36): Phaser.GameObjects.Text {
  return scene.add
    .text(scene.scale.width / 2, y, text, textStyle(16, TextColor.accent))
    .setOrigin(0.5);
}

export function addNote(scene: Phaser.Scene, text: string, y: number): Phaser.GameObjects.Text {
  return scene.add
    .text(
      scene.scale.width / 2,
      y,
      text,
      textStyle(8, TextColor.dim, { align: 'center', lineSpacing: 4 }),
    )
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

export { addPanel };
