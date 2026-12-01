import { describe, expect, it } from 'vitest';
import type { StageDef } from '../../src/core/data/schema';
import { mulberry32 } from '../../src/core/rng';
import { pickSpawnPoint, WaveDirector, type WaveEvent } from '../../src/core/waves';

const stage: StageDef = {
  name: 'uji',
  seed: 1,
  ranks: { S: 3, A: 2, B: 1 },
  waveBreakMs: 1000,
  advanceWhenRemainingFraction: 0.25,
  waves: [
    { maxDurationMs: 10000, spawns: [{ enemy: 'bacil', count: 4, intervalMs: 100, delayMs: 0 }] },
    {
      maxDurationMs: 10000,
      spawns: [
        { enemy: 'coccus', count: 2, intervalMs: 50, delayMs: 0 },
        { enemy: 'influenza', count: 1, intervalMs: 0, delayMs: 200 },
      ],
    },
  ],
};

/** Menjalankan director dengan langkah 16 ms; `alive` dikelola oleh callback. */
function run(
  d: WaveDirector,
  ms: number,
  alive: () => number,
  onSpawn: (n: number) => void,
): WaveEvent[] {
  const events: WaveEvent[] = [];
  for (let t = 0; t < ms; t += 16) {
    const tick = d.update(16, alive());
    onSpawn(tick.spawns.length);
    events.push(...tick.events);
  }
  return events;
}

describe('WaveDirector', () => {
  it('jeda dulu, lalu memulai wave 1 dan men-spawn sesuai jadwal', () => {
    const d = new WaveDirector(stage);
    let alive = 0;
    const events = run(
      d,
      990,
      () => alive,
      (n) => (alive += n),
    );
    expect(events).toEqual([]);
    const ev2 = run(
      d,
      400,
      () => alive,
      (n) => (alive += n),
    );
    expect(ev2[0]).toEqual({ type: 'waveStart', wave: 1, total: 2 });
    expect(alive).toBe(4);
  });

  it('wave non-terakhir selesai saat sisa <= fraksi; wave terakhir harus 0', () => {
    const d = new WaveDirector(stage);
    let alive = 0;
    run(
      d,
      1500,
      () => alive,
      (n) => (alive += n),
    );
    alive = 1; // 4 * 0.25 = 1 -> boleh lanjut
    const ev = run(
      d,
      32,
      () => alive,
      (n) => (alive += n),
    );
    expect(ev).toContainEqual({ type: 'waveCleared', wave: 1, noHit: true });
    run(
      d,
      1500,
      () => alive,
      (n) => (alive += n),
    ); // jeda + wave 2 spawn semua
    expect(d.currentWave).toBe(2);
    expect(d.finished).toBe(false);
    alive = 1;
    expect(
      run(
        d,
        100,
        () => alive,
        () => undefined,
      ),
    ).toEqual([]);
    alive = 0;
    const end = run(
      d,
      32,
      () => alive,
      () => undefined,
    );
    expect(end).toContainEqual({ type: 'stageCleared' });
    expect(d.finished).toBe(true);
  });

  it('mencatat damage pemain untuk bonus wave tanpa damage', () => {
    const d = new WaveDirector(stage);
    let alive = 0;
    run(
      d,
      1500,
      () => alive,
      (n) => (alive += n),
    );
    d.notePlayerDamaged();
    alive = 0;
    expect(
      run(
        d,
        32,
        () => alive,
        () => undefined,
      ),
    ).toContainEqual({
      type: 'waveCleared',
      wave: 1,
      noHit: false,
    });
  });

  it('wave non-terakhir lanjut otomatis setelah maxDurationMs', () => {
    const d = new WaveDirector({
      ...stage,
      waves: [{ ...stage.waves[0]!, maxDurationMs: 2000 }, stage.waves[1]!],
    });
    let alive = 0;
    const ev = run(
      d,
      3200,
      () => alive,
      (n) => (alive += n),
    );
    expect(alive).toBe(4);
    expect(ev).toContainEqual({ type: 'waveCleared', wave: 1, noHit: true });
  });
});

describe('pickSpawnPoint', () => {
  const arena = { x: 16, y: 16, width: 608, height: 328 };

  it('selalu di tepi arena dan di luar radius aman pemain (1000 seed)', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const rng = mulberry32(seed);
      const player = { x: 16 + rng() * 608, y: 16 + rng() * 328 };
      const p = pickSpawnPoint(rng, arena, player, 90, 14);
      expect(Math.hypot(p.x - player.x, p.y - player.y)).toBeGreaterThanOrEqual(90);
      const onVertical = Math.abs(p.x - 30) < 1e-9 || Math.abs(p.x - 610) < 1e-9;
      const onHorizontal = Math.abs(p.y - 30) < 1e-9 || Math.abs(p.y - 330) < 1e-9;
      expect(onVertical || onHorizontal).toBe(true);
    }
  });

  it('memakai sudut terjauh bila tidak ada titik aman', () => {
    const p = pickSpawnPoint(mulberry32(1), arena, { x: 30, y: 30 }, 10000, 14, 5);
    expect(p).toEqual({ x: 610, y: 330 });
  });
});
