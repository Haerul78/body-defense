/**
 * Logika HP, i-frame, perisai, combo & skor — tanpa Phaser.
 * Waktu selalu dikirim dari luar (`now` dalam ms) sehingga mudah diuji dan bebas jam dinding.
 */
import type { Rank } from './save/SaveData';
import type { DropEntry, PickupKind } from './data/schema';
import type { Rng } from './rng';

export type DamageResult = 'ignored' | 'shielded' | 'hit' | 'dead';

export class Health {
  hp: number;
  shield = false;
  private invulnUntil = -Infinity;

  private max: number;

  constructor(
    maxHp: number,
    private readonly hitInvulnMs: number,
  ) {
    this.max = maxHp;
    this.hp = maxHp;
  }

  get maxHp(): number {
    return this.max;
  }

  /** Upgrade hati maksimum: slot baru langsung terisi. */
  raiseMaxHp(amount: number): void {
    if (this.dead || amount <= 0) return;
    this.max += amount;
    this.hp += amount;
  }

  get dead(): boolean {
    return this.hp <= 0;
  }

  isInvulnerable(now: number): boolean {
    return now < this.invulnUntil;
  }

  /** Dipakai dash: memperpanjang i-frame tanpa memperpendek yang sudah ada. */
  grantInvulnerability(now: number, ms: number): void {
    this.invulnUntil = Math.max(this.invulnUntil, now + ms);
  }

  /**
   * Menerapkan damage. Perisai menyerap satu serangan penuh (termasuk serangan boss — perbaikan
   * bug versi Java yang kontak boss = mati instan tanpa memedulikan perisai).
   */
  damage(amount: number, now: number): DamageResult {
    if (this.dead || amount <= 0 || this.isInvulnerable(now)) return 'ignored';
    if (this.shield) {
      this.shield = false;
      this.grantInvulnerability(now, this.hitInvulnMs);
      return 'shielded';
    }
    this.hp = Math.max(0, this.hp - amount);
    this.grantInvulnerability(now, this.hitInvulnMs);
    return this.hp <= 0 ? 'dead' : 'hit';
  }

  /** Mengembalikan jumlah HP yang benar-benar dipulihkan. */
  heal(amount: number): number {
    if (this.dead) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - before;
  }
}

export interface ComboConfig {
  windowMs: number;
  killsPerStep: number;
  maxMultiplier: number;
}

export class ComboScore {
  score = 0;
  combo = 0;
  bestCombo = 0;
  private lastKillAt = -Infinity;

  constructor(private readonly cfg: ComboConfig) {}

  get multiplier(): number {
    return Math.min(this.cfg.maxMultiplier, 1 + Math.floor(this.combo / this.cfg.killsPerStep));
  }

  /** Memutus combo bila jendela waktu habis. Mengembalikan true bila combo baru saja putus. */
  update(now: number): boolean {
    if (this.combo > 0 && now - this.lastKillAt > this.cfg.windowMs) {
      this.combo = 0;
      return true;
    }
    return false;
  }

  /** Mencatat kill; mengembalikan poin yang didapat (setelah multiplier). */
  addKill(points: number, now: number): number {
    this.update(now);
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.lastKillAt = now;
    const gained = points * this.multiplier;
    this.score += gained;
    return gained;
  }

  addBonus(points: number): void {
    this.score += points;
  }

  breakCombo(): void {
    this.combo = 0;
  }

  /** Sisa jendela combo 0..1 untuk HUD. */
  windowRemaining(now: number): number {
    if (this.combo === 0) return 0;
    return Math.max(0, 1 - (now - this.lastKillAt) / this.cfg.windowMs);
  }
}

export function rankFor(score: number, thresholds: { S: number; A: number; B: number }): Rank {
  if (score >= thresholds.S) return 'S';
  if (score >= thresholds.A) return 'A';
  if (score >= thresholds.B) return 'B';
  return 'C';
}

const RANK_ORDER: Rank[] = ['C', 'B', 'A', 'S'];
export function betterRank(a: Rank | null, b: Rank): Rank {
  if (a === null) return b;
  return RANK_ORDER.indexOf(a) >= RANK_ORDER.indexOf(b) ? a : b;
}

/** Undian drop berurutan kumulatif; total peluang <= 1 dijamin validasi data. */
export function rollDrop(rng: Rng, table: readonly DropEntry[]): PickupKind | null {
  const r = rng();
  let acc = 0;
  for (const d of table) {
    acc += d.chance;
    if (r < acc) return d.item;
  }
  return null;
}
