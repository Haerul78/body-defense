import * as Phaser from 'phaser';
import { animKey } from '../managers/AnimationRegistry';

const FLASH_MS = 60;

export type BossAnim = 'spawn' | 'idle' | 'move' | 'telegraph' | 'attack' | 'transition' | 'death';

/**
 * Tubuh boss di dunia. Perilaku ada di `core/boss.ts` (BossBrain); kelas ini hanya fisika,
 * kedip saat terkena, dan animasi. Animasi yang belum tersedia diabaikan sehingga tekstur
 * sementara tetap bisa dipakai sebelum sprite final disetujui.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite {
  private flashUntil = 0;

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
    const key = animKey(this.texture.key, tag);
    if (this.scene.anims.exists(key)) this.play(key);
  }

  flash(now: number): void {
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
