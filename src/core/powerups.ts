/**
 * Power-up sementara (GDD §3.10) — logika murni (tanpa Phaser). Waktu selalu dikirim dari luar
 * (jam game, ms), sehingga berhenti saat game dijeda dan bebas jam dinding.
 */
import { POWERUP_KINDS, type PowerUpKind } from './data/schema';

export class PowerUps {
  private readonly until = new Map<PowerUpKind, number>();

  constructor(private readonly durationMs: number) {}

  /** Mengaktifkan; mengambil yang sudah aktif menyegarkan waktunya (tidak menumpuk/memperpanjang). */
  activate(kind: PowerUpKind, now: number): void {
    this.until.set(kind, now + this.durationMs);
  }

  isActive(kind: PowerUpKind, now: number): boolean {
    return (this.until.get(kind) ?? -Infinity) > now;
  }

  leftMs(kind: PowerUpKind, now: number): number {
    return Math.max(0, (this.until.get(kind) ?? 0) - now);
  }

  /** Sisa waktu 0..1 (1 = baru diambil). */
  fraction(kind: PowerUpKind, now: number): number {
    return this.leftMs(kind, now) / this.durationMs;
  }

  /** Yang sedang aktif, dengan urutan tetap (sesuai `POWERUP_KINDS`). */
  active(now: number): { kind: PowerUpKind; left: number }[] {
    return POWERUP_KINDS.filter((k) => this.isActive(k, now)).map((kind) => ({
      kind,
      left: this.fraction(kind, now),
    }));
  }

  clear(): void {
    this.until.clear();
  }
}

export interface Target {
  x: number;
  y: number;
  /** Jari-jari target; jarak dihitung ke tepinya, bukan ke pusat. */
  r: number;
}

const edgeDistance = (px: number, py: number, t: Target): number =>
  Math.max(0, Math.hypot(t.x - px, t.y - py) - t.r);

/** Indeks target terdekat dalam `range` (diukur ke tepi), atau -1. */
export function nearestWithin(
  px: number,
  py: number,
  targets: readonly Target[],
  range: number,
): number {
  let best = -1;
  let bestDist = Infinity;
  targets.forEach((t, i) => {
    const d = edgeDistance(px, py, t);
    if (d <= range && d < bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
}

/**
 * Memutar vektor kecepatan menuju target paling banyak `maxTurnRad`; panjangnya (laju) tetap.
 * Tidak pernah berputar melewati target, dan memilih sisi putar terpendek.
 */
export function steerToward(
  vx: number,
  vy: number,
  px: number,
  py: number,
  tx: number,
  ty: number,
  maxTurnRad: number,
): { x: number; y: number } {
  const speed = Math.hypot(vx, vy);
  if (speed === 0) return { x: vx, y: vy };
  const want = Math.atan2(ty - py, tx - px);
  const have = Math.atan2(vy, vx);
  // Selisih sudut dinormalkan ke (-PI, PI].
  let diff = want - have;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-maxTurnRad, Math.min(maxTurnRad, diff));
  return { x: Math.cos(have + turn) * speed, y: Math.sin(have + turn) * speed };
}

/** Indeks target yang tepinya masuk radius aura. */
export function auraHits(
  px: number,
  py: number,
  radius: number,
  targets: readonly Target[],
): number[] {
  const out: number[] = [];
  targets.forEach((t, i) => {
    if (edgeDistance(px, py, t) <= radius) out.push(i);
  });
  return out;
}

/**
 * Denyut aura: berdenyut sekali segera saat power-up mulai aktif, lalu tiap `intervalMs`.
 * Berhenti dan siap lagi saat power-up mati.
 */
export class PulseClock {
  private nextAt: number | null = null;

  constructor(private readonly intervalMs: number) {}

  due(now: number, active: boolean): boolean {
    if (!active) {
      this.nextAt = null;
      return false;
    }
    if (this.nextAt === null || now >= this.nextAt) {
      this.nextAt = now + this.intervalMs;
      return true;
    }
    return false;
  }
}
