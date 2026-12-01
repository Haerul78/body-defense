import * as Phaser from 'phaser';
import { firstAvailable, HoldRepeat, nextFocus, type Dir, type Pos } from '../core/menuNav';
import type { Button } from './Button';
import { onKeyDown } from './keys';

export interface MenuNavOptions {
  /** Esc / tombol B / Start. Tanpa ini, tombol kembali tidak berbuat apa-apa. */
  back?: () => void;
  /** Indeks tombol yang difokuskan pertama; bawaan: yang pertama tersedia. */
  initial?: number;
  /** Dipanggil tiap fokus berpindah (termasuk saat mouse melintas di atas tombol). */
  onFocus?: (index: number) => void;
}

/** Jeda setelah menu terbuka sebelum Enter/A diterima (tombol yang masih ditahan dari layar lama). */
const ARM_MS = 250;
const STICK = 0.5;
const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
};
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

/**
 * Navigasi menu dengan keyboard (panah/WASD, Enter/Spasi, Esc), gamepad (D-pad/stik kiri, A, B/Start),
 * dan mouse (melintas = fokus). Tujuan fokus ditentukan dari posisi tombol di layar, sehingga daftar
 * vertikal, baris horizontal, dan kisi memakai aturan yang sama (lihat `core/menuNav.ts`).
 */
export class MenuNav {
  private index: number;
  private readonly bornAt = performance.now();
  private readonly repeat: Record<Dir, HoldRepeat> = {
    up: new HoldRepeat(),
    down: new HoldRepeat(),
    left: new HoldRepeat(),
    right: new HoldRepeat(),
  };
  /** Arah/tombol yang sudah ditahan saat menu dibuka: diabaikan sampai dilepas. */
  private readonly held = new Set<string>();
  private padConfirm = false;
  private padBack = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly buttons: readonly Button[],
    private readonly opts: MenuNavOptions = {},
  ) {
    const first = firstAvailable(this.positions());
    this.index =
      opts.initial !== undefined && this.positions()[opts.initial] ? opts.initial : first;

    const pad = this.pad();
    if (pad) {
      for (const d of DIRS) if (this.padHeld(pad, d)) this.held.add(d);
      this.padConfirm = pad.A;
      this.padBack = pad.B || (pad.buttons[9]?.pressed ?? false);
    }

    buttons.forEach((b, i) => b.on('pointerover', () => b.isEnabled && this.setFocus(i)));
    onKeyDown(scene, (e) => this.onKey(e));
    const poll = (): void => this.pollPad();
    scene.events.on(Phaser.Scenes.Events.UPDATE, poll);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.UPDATE, poll),
    );
    this.apply();
  }

  get focused(): number {
    return this.index;
  }

  setFocus(index: number): void {
    if (index < 0 || index >= this.buttons.length || index === this.index) return;
    this.index = index;
    this.apply();
  }

  private positions(): (Pos | null)[] {
    return this.buttons.map((b) =>
      b.active && b.visible && b.isEnabled ? { x: b.x, y: b.y } : null,
    );
  }

  private apply(): void {
    this.buttons.forEach((b, i) => b.setFocused(i === this.index));
    // Dibaca test e2e (nama tombol yang sedang difokuskan).
    this.scene.data.set('menuFocus', this.buttons[this.index]?.name ?? null);
    if (this.index >= 0) this.opts.onFocus?.(this.index);
  }

  private move(dir: Dir): void {
    const next = nextFocus(this.positions(), this.index, dir);
    if (next !== this.index) this.setFocus(next);
  }

  private armed(): boolean {
    return performance.now() - this.bornAt >= ARM_MS;
  }

  private activate(): void {
    if (this.armed()) this.buttons[this.index]?.activate();
  }

  private onKey(e: KeyboardEvent): void {
    const dir = KEYS[e.key];
    if (dir) this.move(dir);
    else if (e.key === 'Enter' || e.key === ' ') this.activate();
    else if (e.key === 'Escape') this.opts.back?.();
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | undefined {
    return this.scene.input.gamepad?.pad1 ?? undefined;
  }

  private padHeld(pad: Phaser.Input.Gamepad.Gamepad, dir: Dir): boolean {
    const { x, y } = pad.leftStick;
    switch (dir) {
      case 'up':
        return pad.up || y < -STICK;
      case 'down':
        return pad.down || y > STICK;
      case 'left':
        return pad.left || x < -STICK;
      case 'right':
        return pad.right || x > STICK;
    }
  }

  private pollPad(): void {
    const pad = this.pad();
    if (!pad) return;
    const now = performance.now();
    for (const d of DIRS) {
      const down = this.padHeld(pad, d);
      if (this.held.has(d)) {
        if (!down) this.held.delete(d);
        continue;
      }
      if (this.repeat[d].tick(down, now)) this.move(d);
    }
    const confirm = pad.A;
    if (confirm && !this.padConfirm) this.activate();
    this.padConfirm = confirm;
    const back = pad.B || (pad.buttons[9]?.pressed ?? false);
    // Tanpa jeda pengaman: B yang sudah ditahan saat menu dibuka tercatat di `padBack` awal.
    if (back && !this.padBack) this.opts.back?.();
    this.padBack = back;
  }
}
