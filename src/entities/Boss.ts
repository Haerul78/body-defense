import * as Phaser from 'phaser';
import { animKey } from '../managers/AnimationRegistry';

const FLASH_MS = 60;
/** Jarak antar kedip: 2,8/detik walau peluru datang lebih cepat (batas A.4: 3/detik). */
const FLASH_GAP_MS = 360;

export type BossAnim = 'spawn' | 'idle' | 'move' | 'telegraph' | 'attack' | 'transition' | 'death';

/** Animasi sekali putar yang dilanjutkan `idle`, bukan menahan frame terakhir. */
const THEN_IDLE: ReadonlySet<BossAnim> = new Set(['spawn', 'transition']);

/**
 * Tubuh boss di dunia. Perilaku ada di `core/boss.ts` (BossBrain); kelas ini hanya fisika,
 * kedip saat terkena, dan animasi.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite {
  private flashUntil = 0;
  private nextFlashAt = 0;

  appear(x: number, y: number, radius: number): this {
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(radius, this.width / 2 - radius, this.height / 2 - radius);
    body.setAllowGravity(false);
    body.setCollideWorldBounds(true);
    this.clearTint();
    this.setAlpha(1).setDepth(2.5);
    return this;
  }

  playAnim(tag: BossAnim): void {
    // Buang antrean lama agar `idle` tidak muncul lagi setelah animasi lain (mis. death).
    this.anims.chain();
    this.play(animKey(this.texture.key, tag));
    if (THEN_IDLE.has(tag)) this.chain(animKey(this.texture.key, 'idle'));
  }

  flash(now: number): void {
    if (now < this.nextFlashAt) return;
    this.nextFlashAt = now + FLASH_GAP_MS;
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.flashUntil = now + FLASH_MS;
  }

  tickFlash(now: number): void {
    if (this.flashUntil && now >= this.flashUntil) {
      this.flashUntil = 0;
      this.clearTint();
    }
  }
}
