import * as Phaser from 'phaser';
import { FACES_MOVEMENT, SPRITES } from '../assets/manifest';
import { HitFlashGate } from '../core/blink';
import type { EnemyDef, EnemyKind } from '../core/data/schema';
import { animKey } from '../managers/AnimationRegistry';
import { applyHitTint } from './hitTint';

export interface EnemyContext {
  now: number;
  playerX: number;
  playerY: number;
  /** Dipanggil musuh ranged saat menembak; arah sudah ternormalisasi. */
  shoot(enemy: Enemy, dirX: number, dirY: number): void;
}

const FLASH_MS = 80;
const SWARM_WOBBLE_RAD = 0.7;
const RANGED_BAND = 14;

/**
 * Musuh ter-pool. Gerak memakai arah ternormalisasi (memperbaiki bug Java: gerak sumbu X/Y terpisah
 * membuat diagonal lebih cepat). Separasi antar musuh ditangani collider Arcade di scene.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = 'bacil';
  def!: EnemyDef;
  hp = 0;
  private flashUntil = 0;
  private readonly flashGate = new HitFlashGate();
  private nextShotAt = 0;
  private phase = 0;

  spawn(kind: EnemyKind, def: EnemyDef, x: number, y: number, now: number, phase: number): this {
    this.kind = kind;
    this.def = def;
    this.hp = def.hp;
    this.phase = phase;
    const tex = SPRITES[kind];
    // Frame '0' dulu: tanpa frame, atlas memakai __BASE (seluruh sheet) sehingga ukuran body salah.
    this.setTexture(tex, '0');
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(def.radius, this.width / 2 - def.radius, this.height / 2 - def.radius);
    body.setAllowGravity(false);
    body.setCollideWorldBounds(true);
    this.clearTint();
    this.flashUntil = 0;
    this.flashGate.reset();
    this.setAlpha(1);
    this.setDepth(2);
    this.setFlipX(false);
    this.anims.chain(); // kosongkan antrean chain dari pemakaian pool sebelumnya
    this.play(animKey(tex, 'spawn')).chain(animKey(tex, 'move'));
    this.nextShotAt =
      now + (def.ranged ? def.ranged.fireIntervalMs * (0.5 + phase / (Math.PI * 4)) : 0);
    return this;
  }

  /** Mengurangi HP; true bila musuh mati karena serangan ini. */
  hit(damage: number, now: number, calmFlashes: boolean): boolean {
    if (!this.active || this.hp <= 0) return false;
    this.hp -= damage;
    if (this.flashGate.tryStart(now)) {
      applyHitTint(this, calmFlashes);
      this.flashUntil = now + FLASH_MS;
    }
    return this.hp <= 0;
  }

  think(ctx: EnemyContext): void {
    if (!this.active) return;
    if (this.flashUntil && ctx.now >= this.flashUntil) {
      this.flashUntil = 0;
      this.clearTint();
    }
    const dx = ctx.playerX - this.x;
    const dy = ctx.playerY - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    let ux = dx / dist;
    let uy = dy / dist;
    const speed = this.def.speed;

    switch (this.def.behavior) {
      case 'chase':
        break;
      case 'swarm': {
        const a = Math.sin(ctx.now / 220 + this.phase) * SWARM_WOBBLE_RAD;
        const c = Math.cos(a);
        const s = Math.sin(a);
        [ux, uy] = [ux * c - uy * s, ux * s + uy * c];
        break;
      }
      case 'ranged': {
        const r = this.def.ranged!;
        if (Math.abs(dist - r.preferredDistance) <= RANGED_BAND) {
          // Mengitari pemain pada jarak yang disukai.
          const dir = Math.sin(this.phase) >= 0 ? 1 : -1;
          [ux, uy] = [-uy * dir * 0.6, ux * dir * 0.6];
        } else if (dist < r.preferredDistance) {
          ux = -ux;
          uy = -uy;
        }
        if (ctx.now >= this.nextShotAt) {
          this.nextShotAt = ctx.now + r.fireIntervalMs;
          ctx.shoot(this, dx / dist, dy / dist);
        }
        break;
      }
    }
    this.setVelocity(ux * speed, uy * speed);
    if (FACES_MOVEMENT.has(this.kind) && Math.abs(ux) > 0.2) this.setFlipX(ux < 0);
  }

  kill(): void {
    this.anims.stop();
    this.disableBody(true, true);
  }
}
