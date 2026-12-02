/**
 * Kemampuan aktif sel imun (tombol Q / klik kanan / RB) — logika murni (tanpa Phaser).
 * Waktu selalu dikirim dari luar (jam game, ms). Angkanya ada di `src/data/characters.json`.
 */
import type { Target } from './powerups';

/** Jeda isi-ulang satu kemampuan. */
export class AbilityClock {
  private readyAt = 0;

  constructor(private readonly cooldownMs: number) {}

  ready(now: number): boolean {
    return now >= this.readyAt;
  }

  use(now: number): void {
    this.readyAt = now + this.cooldownMs;
  }

  /** Kesiapan 0..1 (1 = siap) untuk HUD. */
  fraction(now: number): number {
    if (this.cooldownMs <= 0) return 1;
    return Math.min(1, Math.max(0, 1 - (this.readyAt - now) / this.cooldownMs));
  }
}

export interface EatTarget extends Target {
  hp: number;
  /** false untuk musuh yang tidak boleh ditelan (mis. penembak jarak jauh). */
  edible: boolean;
}

/**
 * Fagositosis: musuh kecil yang tepinya dalam `range`, berada di busur `arcDeg` di depan arah bidik,
 * HP-nya <= `maxHp`, dan boleh ditelan. Diurutkan dari yang terdekat, paling banyak `maxTargets`.
 * Mengembalikan indeks target.
 */
export function phagocytosisTargets(
  px: number,
  py: number,
  aimX: number,
  aimY: number,
  range: number,
  arcDeg: number,
  maxHp: number,
  maxTargets: number,
  targets: readonly EatTarget[],
): number[] {
  // Tanpa arah bidik, anggap menghadap kanan (arah awal pemain).
  const aimLen = Math.hypot(aimX, aimY);
  const ax = aimLen === 0 ? 1 : aimX / aimLen;
  const ay = aimLen === 0 ? 0 : aimY / aimLen;
  const minDot = Math.cos((arcDeg / 2) * (Math.PI / 180));
  return targets
    .map((t, i) => {
      const dx = t.x - px;
      const dy = t.y - py;
      const dist = Math.hypot(dx, dy);
      const edge = Math.max(0, dist - t.r);
      // Target yang menumpuk pemain (jarak 0) dianggap tepat di depan.
      const dot = dist === 0 ? 1 : (dx * ax + dy * ay) / dist;
      return { i, edge, dot, t };
    })
    .filter(({ edge, dot, t }) => t.edible && t.hp <= maxHp && edge <= range && dot >= minDot)
    .sort((a, b) => a.edge - b.edge)
    .slice(0, maxTargets)
    .map(({ i }) => i);
}

/** Hati yang dipulihkan: 1 bila yang ditelan cukup banyak, selain itu 0. */
export const phagocytosisHeal = (eaten: number, atLeast: number): number =>
  eaten >= atLeast ? 1 : 0;
