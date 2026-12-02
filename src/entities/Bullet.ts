import * as Phaser from 'phaser';
import { animKey } from '../managers/AnimationRegistry';

export interface FireOptions {
  speed: number;
  radius: number;
  damage: number;
  /** Jarak tempuh maksimum (peluru pemain). */
  range?: number;
  /** Umur maksimum dalam ms (peluru musuh). */
  lifetimeMs?: number;
  /** Jumlah target tambahan yang bisa ditembus. */
  pierce?: number;
  /** Pembesaran sprite (tembakan terisi); jari-jari hitbox `radius` sudah termasuk pembesaran. */
  scale?: number;
}

/** Peluru ter-pool (pemain & musuh). Tidak pernah dibuat dengan `new` saat gameplay. */
export class Bullet extends Phaser.Physics.Arcade.Sprite {
  damage = 1;
  private speed = 0;
  private travelled = 0;
  private maxDistance = Infinity;
  /** Umur dihitung dari delta, sehingga tidak ikut berjalan saat game dijeda. */
  private ageMs = 0;
  private lifetimeMs = Infinity;
  private pierceLeft = 0;
  private readonly alreadyHit = new Set<object>();

  fire(x: number, y: number, dirX: number, dirY: number, o: FireOptions): this {
    this.enableBody(true, x, y, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const scale = o.scale ?? 1;
    this.setScale(scale);
    // Offset body dihitung dalam ruang sprite sebelum skala agar pusat hitbox tetap di pusat sprite.
    body.setCircle(o.radius, this.width / 2 - o.radius / scale, this.height / 2 - o.radius / scale);
    body.setAllowGravity(false);
    this.setDepth(2);
    this.speed = o.speed;
    this.damage = o.damage;
    this.travelled = 0;
    this.maxDistance = o.range ?? Infinity;
    this.ageMs = 0;
    this.lifetimeMs = o.lifetimeMs ?? Infinity;
    this.pierceLeft = o.pierce ?? 0;
    this.alreadyHit.clear();
    this.setVelocity(dirX * o.speed, dirY * o.speed);
    this.play(animKey(this.texture.key, 'fly'));
    return this;
  }

  /**
   * Mencatat tabrakan dengan `target`. False bila peluru ini sudah pernah mengenainya: peluru
   * tembus tumpang tindih beberapa frame, tetapi damage hanya boleh sekali per target.
   */
  claimHit(target: object): boolean {
    if (!this.active || this.alreadyHit.has(target)) return false;
    this.alreadyHit.add(target);
    return true;
  }

  /** Dipanggil setelah damage: mati, kecuali masih bisa menembus. */
  afterHit(): void {
    if (this.pierceLeft > 0) this.pierceLeft -= 1;
    else this.kill();
  }

  // Sprite.preUpdate memajukan animasi; update() dipanggil Group (runChildUpdate).
  override update(_time: number, delta: number): void {
    if (!this.active) return;
    this.travelled += (this.speed * delta) / 1000;
    this.ageMs += delta;
    const b = this.scene.physics.world.bounds;
    if (
      this.travelled >= this.maxDistance ||
      this.ageMs >= this.lifetimeMs ||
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
