import * as Phaser from 'phaser';
import { SceneKeys } from '../config/constants';
import type { UpgradeOption } from '../core/EventBus';
import { services } from '../managers/services';
import { addNote, addPanel, addTitle, Button } from '../ui/Button';
import { tr } from '../ui/i18n';
import { onKeyDown } from '../ui/keys';
import { TextColor, textStyle } from '../ui/theme';

/** Jeda sebelum pilihan diterima, agar tombol yang masih ditekan saat bertarung tidak memilih. */
export const PICK_ARM_MS = 500;

const CARD_W = 172;
const CARD_GAP = 16;

/**
 * Overlay "pilih 1 dari 3 upgrade" di antara wave (GDD §3.10). Game dijeda; hasilnya dikirim
 * lewat EventBus. Bisa dipakai dengan mouse, keyboard (1–3, panah + Enter), dan gamepad.
 */
export class UpgradePickScene extends Phaser.Scene {
  private options: UpgradeOption[] = [];
  private buttons: Button[] = [];
  private frames!: Phaser.GameObjects.Graphics;
  private focus = 0;
  private openedMs = 0;
  private done = false;
  private padPrev = { left: false, right: false, confirm: false };

  constructor() {
    super(SceneKeys.UpgradePick);
  }

  init(data: { options: UpgradeOption[] }): void {
    this.options = data.options;
  }

  create(): void {
    this.done = false;
    this.openedMs = 0;
    this.focus = 0;
    // Tombol gamepad yang sedang ditahan tidak dihitung sebagai tekanan baru.
    this.padPrev = { left: true, right: true, confirm: true };

    const t = tr(this);
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.65);
    addTitle(this, t('upgrade.title'), 72);

    const total = this.options.length * CARD_W + (this.options.length - 1) * CARD_GAP;
    const left = (width - total) / 2 + CARD_W / 2;
    this.frames = this.add.graphics().setDepth(1);
    this.buttons = this.options.map((o, i) => {
      const x = left + i * (CARD_W + CARD_GAP);
      addPanel(this, x, 182, CARD_W, 150);
      const wrap = { align: 'center', wordWrap: { width: CARD_W - 20 }, lineSpacing: 5 } as const;
      this.add.text(x, 132, o.name, textStyle(8, TextColor.accent, wrap)).setOrigin(0.5);
      this.add.text(x, 174, o.description, textStyle(8, TextColor.body, wrap)).setOrigin(0.5);
      this.add
        .text(
          x,
          208,
          t('upgrade.level', { level: o.level, max: o.maxLevel }),
          textStyle(8, TextColor.dim),
        )
        .setOrigin(0.5);
      const button = new Button(
        this,
        x,
        234,
        t('upgrade.choose', { n: i + 1 }),
        () => this.choose(i),
        {
          width: CARD_W - 40,
          silent: true,
        },
      );
      button.on('pointerover', () => this.setFocus(i));
      return button;
    });
    addNote(this, t('upgrade.hint'), 292);
    this.setFocus(0);

    onKeyDown(this, (e) => {
      const digit = ['1', '2', '3'].indexOf(e.key);
      if (digit >= 0) this.choose(digit);
      else if (e.key === 'ArrowLeft' || e.key === 'a') this.setFocus(this.focus - 1);
      else if (e.key === 'ArrowRight' || e.key === 'd') this.setFocus(this.focus + 1);
      else if (e.key === 'Enter') this.choose(this.focus);
    });
  }

  override update(_time: number, delta: number): void {
    this.openedMs += delta;
    const pad = this.input.gamepad?.pad1;
    if (!pad) return;
    const now = {
      left: pad.left || pad.leftStick.x < -0.5,
      right: pad.right || pad.leftStick.x > 0.5,
      confirm: pad.A,
    };
    if (now.left && !this.padPrev.left) this.setFocus(this.focus - 1);
    if (now.right && !this.padPrev.right) this.setFocus(this.focus + 1);
    if (now.confirm && !this.padPrev.confirm) this.choose(this.focus);
    this.padPrev = now;
  }

  /** Dipakai debug API (bot & test). */
  optionIds(): string[] {
    return this.options.map((o) => o.id);
  }

  /** Memilih kartu ke-`index`; diabaikan selama jeda pengaman. */
  choose(index: number): boolean {
    const option = this.options[index];
    if (this.done || !option || this.openedMs < PICK_ARM_MS) return false;
    this.done = true;
    services(this).events.emit('upgrade:chosen', option.id);
    this.scene.resume(SceneKeys.Game);
    this.scene.stop();
    return true;
  }

  private setFocus(index: number): void {
    const n = this.buttons.length;
    this.focus = ((index % n) + n) % n;
    this.frames.clear();
    const b = this.buttons[this.focus]!;
    this.frames.lineStyle(2, 0xf9c22b).strokeRect(b.x - CARD_W / 2 - 2, 105, CARD_W + 4, 154);
  }
}
