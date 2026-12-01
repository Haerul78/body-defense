/**
 * Pengatur wave & titik spawn — tanpa Phaser.
 * Perbaikan dari versi Java: musuh tidak lagi muncul di posisi acak di seluruh layar (bisa tepat
 * di atas pemain); mereka masuk dari tepi arena dengan jarak aman minimum dari pemain.
 */
import type { EnemyKind, StageDef } from './data/schema';
import type { Rng } from './rng';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Memilih titik di sepanjang tepi arena (dikurangi margin) yang berjarak >= safeRadius dari pemain.
 * Bila tidak ditemukan setelah beberapa percobaan, memakai sudut arena terjauh dari pemain.
 */
export function pickSpawnPoint(
  rng: Rng,
  arena: Rect,
  player: Point,
  safeRadius: number,
  margin: number,
  attempts = 24,
): Point {
  const left = arena.x + margin;
  const right = arena.x + arena.width - margin;
  const top = arena.y + margin;
  const bottom = arena.y + arena.height - margin;
  const w = right - left;
  const h = bottom - top;
  const perimeter = 2 * (w + h);
  for (let i = 0; i < attempts; i++) {
    let d = rng() * perimeter;
    let p: Point;
    if (d < w) p = { x: left + d, y: top };
    else if ((d -= w) < h) p = { x: right, y: top + d };
    else if ((d -= h) < w) p = { x: right - d, y: bottom };
    else p = { x: left, y: bottom - (d - w) };
    if (Math.hypot(p.x - player.x, p.y - player.y) >= safeRadius) return p;
  }
  const corners: Point[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  return corners.reduce((best, c) =>
    Math.hypot(c.x - player.x, c.y - player.y) > Math.hypot(best.x - player.x, best.y - player.y)
      ? c
      : best,
  );
}

interface ScheduledSpawn {
  enemy: EnemyKind;
  atMs: number;
}

export type WaveEvent =
  | { type: 'waveStart'; wave: number; total: number }
  | { type: 'waveCleared'; wave: number; noHit: boolean }
  | { type: 'stageCleared' };

export interface WaveTick {
  spawns: EnemyKind[];
  events: WaveEvent[];
}

type Phase = 'break' | 'active' | 'done';

/**
 * Mesin status wave:
 * - `break` → jeda sebelum wave (waveBreakMs), lalu `active`.
 * - `active` → spawn sesuai jadwal; wave selesai bila semua sudah di-spawn dan sisa musuh hidup
 *   <= fraksi total (wave terakhir: harus 0), atau maxDurationMs terlewati setelah semua di-spawn.
 * - `done` → stage selesai.
 * `pending` = musuh yang sudah diminta tetapi belum hidup (masih telegraf) — dihitung sebagai hidup.
 */
export class WaveDirector {
  private phase: Phase = 'break';
  private waveIndex = -1;
  private elapsed = 0;
  private queue: ScheduledSpawn[] = [];
  private waveTotal = 0;
  private damagedThisWave = false;

  constructor(private readonly stage: StageDef) {}

  get currentWave(): number {
    return this.waveIndex + 1;
  }

  get totalWaves(): number {
    return this.stage.waves.length;
  }

  get finished(): boolean {
    return this.phase === 'done';
  }

  /** Dipanggil saat pemain terkena damage (untuk bonus wave tanpa damage). */
  notePlayerDamaged(): void {
    this.damagedThisWave = true;
  }

  private startWave(index: number): WaveEvent {
    const wave = this.stage.waves[index]!;
    this.phase = 'active';
    this.waveIndex = index;
    this.elapsed = 0;
    this.damagedThisWave = false;
    this.queue = wave.spawns
      .flatMap((g) =>
        Array.from({ length: g.count }, (_, i) => ({
          enemy: g.enemy,
          atMs: g.delayMs + i * g.intervalMs,
        })),
      )
      .sort((a, b) => a.atMs - b.atMs);
    this.waveTotal = this.queue.length;
    return { type: 'waveStart', wave: index + 1, total: this.stage.waves.length };
  }

  /** Lompat ke akhir wave aktif (debug). Musuh yang belum di-spawn dibuang. */
  skipSpawns(): void {
    this.queue = [];
  }

  update(dtMs: number, aliveOrPending: number): WaveTick {
    const tick: WaveTick = { spawns: [], events: [] };
    if (this.phase === 'done') return tick;
    this.elapsed += dtMs;

    if (this.phase === 'break') {
      if (this.elapsed >= this.stage.waveBreakMs)
        tick.events.push(this.startWave(this.waveIndex + 1));
      return tick;
    }

    while (this.queue.length > 0 && this.queue[0]!.atMs <= this.elapsed) {
      tick.spawns.push(this.queue.shift()!.enemy);
    }

    if (this.queue.length === 0) {
      const wave = this.stage.waves[this.waveIndex]!;
      const isLast = this.waveIndex === this.stage.waves.length - 1;
      const alive = aliveOrPending + tick.spawns.length;
      const threshold = isLast
        ? 0
        : Math.floor(this.waveTotal * this.stage.advanceWhenRemainingFraction);
      const timedOut = !isLast && this.elapsed >= wave.maxDurationMs;
      if (alive <= threshold || timedOut) {
        tick.events.push({
          type: 'waveCleared',
          wave: this.waveIndex + 1,
          noHit: !this.damagedThisWave,
        });
        if (isLast) {
          this.phase = 'done';
          tick.events.push({ type: 'stageCleared' });
        } else {
          this.phase = 'break';
          this.elapsed = 0;
        }
      }
    }
    return tick;
  }
}
