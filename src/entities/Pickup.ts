import * as Phaser from 'phaser';
import { PICKUPS } from '../assets/manifest';
import { blinkAlpha } from '../core/blink';
import type { PickupKind } from '../core/data/schema';
import { animKey } from '../managers/AnimationRegistry';

const BLINK_BEFORE_MS = 2000;

/** Power-up ter-pool: sayur (+1 HP), barbel (perisai 1 serangan) — pewaris item versi Java. */
export class Pickup extends Phaser.Physics.Arcade.Sprite {
  kind: PickupKind = 'sayur';
  private expiresAt = 0;

  spawn(
    kind: PickupKind,
    x: number,
    y: number,
    now: number,
    lifetimeMs: number,
    radius: number,
  ): this {
    this.kind = kind;
    // Frame '0' dulu agar ukuran body tidak diambil dari seluruh sheet.
    this.setTexture(PICKUPS[kind], '0');
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(radius, this.width / 2 - radius, this.height / 2 - radius);
    body.setAllowGravity(false);
    body.setCollideWorldBounds(true);
    this.expiresAt = now + lifetimeMs;
    this.setAlpha(1);
    this.setDepth(1);
    this.play(animKey(PICKUPS[kind], 'idle'));
    return this;
  }

  /** Magnet ke pemain dalam radius; berkedip lalu hilang saat umurnya habis. */
  tick(
    now: number,
    px: number,
    py: number,
    magnetRadius: number,
    magnetSpeed: number,
    calmFlashes: boolean,
  ): void {
    if (!this.active) return;
    if (now >= this.expiresAt) {
      this.kill();
      return;
    }
    const left = this.expiresAt - now;
    this.setAlpha(left < BLINK_BEFORE_MS ? blinkAlpha(now, calmFlashes) : 1);
    const dx = px - this.x;
    const dy = py - this.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d <= magnetRadius)
      this.setVelocity((dx / d) * magnetSpeed, (dy / d) * magnetSpeed);
    else this.setVelocity(0, 0);
  }

  kill(): void {
    this.anims.stop();
    this.disableBody(true, true);
  }
}
