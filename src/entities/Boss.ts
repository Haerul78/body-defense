import * as Phaser from 'phaser';
import { HitFlashGate } from '../core/blink';
import { animKey } from '../managers/AnimationRegistry';
import { applyHitTint } from './hitTint';

const FLASH_MS = 60;

export type BossAnim = 'spawn' | 'idle' | 'move' | 'telegraph' | 'attack' | 'transition' | 'death';

/** Animasi sekali putar yang dilanjutkan `idle`, bukan menahan frame terakhir. */
const THEN_IDLE: ReadonlySet<BossAnim> = new Set(['spawn', 'transition']);

/**
 * Tubuh boss di dunia. Perilaku ada di `core/boss.ts` (BossBrain); kelas ini hanya fisika,
 * kedip saat terkena, dan animasi.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite {
  private flashUntil = 0;
  private standInTint: number | undefined;
  private readonly flashGate = new HitFlashGate();

  /** Warna pengganti selama boss belum punya sprite sendiri. */
  setStandIn(tint: number | undefined): void {
    this.standInTint = tint;
  }

  private resetTint(): void {
    if (this.standInTint === undefined) this.clearTint();
    else this.setTint(this.standInTint).setTintMode(Phaser.TintModes.MULTIPLY);
  }

  appear(x: number, y: number, radius: number): this {
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(radius, this.width / 2 - radius, this.height / 2 - radius);
    body.setAllowGravity(false);
    body.setCollideWorldBounds(true);
    this.resetTint();
    this.setAlpha(1).setDepth(2.5);
    return this;
  }

  playAnim(tag: BossAnim): void {
    // Buang antrean lama agar `idle` tidak muncul lagi setelah animasi lain (mis. death).
    this.anims.chain();
    this.play(animKey(this.texture.key, tag));
    if (THEN_IDLE.has(tag)) this.chain(animKey(this.texture.key, 'idle'));
  }

  flash(now: number, calmFlashes: boolean): void {
    if (!this.flashGate.tryStart(now)) return;
    applyHitTint(this, calmFlashes);
    this.flashUntil = now + FLASH_MS;
  }

  tickFlash(now: number): void {
    if (this.flashUntil && now >= this.flashUntil) {
      this.flashUntil = 0;
      this.resetTint();
    }
  }
}
