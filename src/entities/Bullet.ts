import * as Phaser from 'phaser';
import { animKey } from '../managers/AnimationRegistry';

export interface FireOptions {
  speed: number;
  radius: number;
  damage: number;
  now: number;
  /** Jarak tempuh maksimum (peluru pemain). */
  range?: number;
  /** Umur maksimum dalam ms (peluru musuh). */
  lifetimeMs?: number;
}

/** Peluru ter-pool (pemain & musuh). Tidak pernah dibuat dengan `new` saat gameplay. */
export class Bullet extends Phaser.Physics.Arcade.Sprite {
  damage = 1;
  private speed = 0;
  private travelled = 0;
  private maxDistance = Infinity;
  private expiresAt = Infinity;

  fire(x: number, y: number, dirX: number, dirY: number, o: FireOptions): this {
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(o.radius, this.width / 2 - o.radius, this.height / 2 - o.radius);
    body.setAllowGravity(false);
    this.setDepth(2);
    this.speed = o.speed;
    this.damage = o.damage;
    this.travelled = 0;
    this.maxDistance = o.range ?? Infinity;
    this.expiresAt = o.lifetimeMs !== undefined ? o.now + o.lifetimeMs : Infinity;
    this.setVelocity(dirX * o.speed, dirY * o.speed);
    this.play(animKey(this.texture.key, 'fly'));
    return this;
  }

  // Sprite.preUpdate memajukan animasi; update() dipanggil Group (runChildUpdate).
  override update(_time: number, delta: number): void {
    if (!this.active) return;
    this.travelled += (this.speed * delta) / 1000;
    const b = this.scene.physics.world.bounds;
    if (
      this.travelled >= this.maxDistance ||
      this.scene.time.now >= this.expiresAt ||
      !b.contains(this.x, this.y)
    ) {
      this.kill();
    }
  }

  kill(): void {
    this.anims.stop();
    this.disableBody(true, true);
  }
}
