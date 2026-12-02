import * as Phaser from 'phaser';
import { PICKUP_STANDIN_TINT, PICKUPS } from '../assets/manifest';
import { blinkAlpha } from '../core/blink';
import type { PickupKind } from '../core/data/schema';
import { animKey } from '../managers/AnimationRegistry';

const BLINK_BEFORE_MS = 2000;

/** Item ter-pool: sayur (+1 HP), barbel (perisai), dan tiga power-up sementara (GDD §3.10). */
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
    // Sprite ter-pool dipakai ulang: selalu atur ulang warna, jangan mewarisi jenis sebelumnya.
    const standIn = PICKUP_STANDIN_TINT[kind];
    if (standIn === undefined) this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    else this.setTint(standIn).setTintMode(Phaser.TintModes.FILL);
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
