import { describe, expect, it } from 'vitest';
import { betterRank, ComboScore, Health, rankFor, rollDrop } from '../../src/core/combat';
import { mulberry32 } from '../../src/core/rng';

describe('Health', () => {
  it('memberi i-frame setelah terkena sehingga damage beruntun diabaikan', () => {
    const h = new Health(3, 1000);
    expect(h.damage(1, 0)).toBe('hit');
    expect(h.damage(1, 500)).toBe('ignored');
    expect(h.hp).toBe(2);
    expect(h.damage(1, 1000)).toBe('hit');
    expect(h.hp).toBe(1);
  });

  it('perisai menyerap satu serangan penuh, termasuk damage besar', () => {
    const h = new Health(3, 1000);
    h.shield = true;
    expect(h.damage(99, 0)).toBe('shielded');
    expect(h.hp).toBe(3);
    expect(h.shield).toBe(false);
  });

  it('mati saat HP 0 dan tidak bisa disembuhkan setelahnya', () => {
    const h = new Health(1, 0);
    expect(h.damage(5, 0)).toBe('dead');
    expect(h.hp).toBe(0);
    expect(h.heal(1)).toBe(0);
    expect(h.damage(1, 10)).toBe('ignored');
  });

  it('heal dibatasi maxHp', () => {
    const h = new Health(3, 0);
    h.damage(1, 0);
    expect(h.heal(5)).toBe(1);
    expect(h.hp).toBe(3);
  });

  it('i-frame dash tidak memperpendek i-frame yang sudah lebih panjang', () => {
    const h = new Health(3, 1000);
    h.damage(1, 0);
    h.grantInvulnerability(100, 250);
    expect(h.isInvulnerable(900)).toBe(true);
  });
});

describe('ComboScore', () => {
  const cfg = { windowMs: 2000, killsPerStep: 3, maxMultiplier: 5 };

  it('multiplier naik tiap 3 kill dalam jendela dan dibatasi x5', () => {
    const c = new ComboScore(cfg);
    const gains = Array.from({ length: 16 }, (_, i) => c.addKill(100, i * 100));
    // kill ke-3 -> combo 3 -> x2; kill ke-6 -> x3; ... dibatasi x5.
    expect(gains.slice(0, 6)).toEqual([100, 100, 200, 200, 200, 300]);
    expect(c.multiplier).toBe(5);
    expect(gains[15]).toBe(500);
  });

  it('combo putus bila jendela habis', () => {
    const c = new ComboScore(cfg);
    c.addKill(100, 0);
    c.addKill(100, 100);
    expect(c.update(2101)).toBe(true);
    expect(c.combo).toBe(0);
    expect(c.addKill(100, 2200)).toBe(100);
    expect(c.bestCombo).toBe(2);
  });

  it('breakCombo mempertahankan skor', () => {
    const c = new ComboScore(cfg);
    c.addKill(100, 0);
    c.breakCombo();
    expect(c.combo).toBe(0);
    expect(c.score).toBe(100);
  });
});

describe('rank', () => {
  const t = { S: 6000, A: 4000, B: 2000 };
  it.each([
    [6000, 'S'],
    [5999, 'A'],
    [2000, 'B'],
    [0, 'C'],
  ] as const)('skor %i -> %s', (score, rank) => expect(rankFor(score, t)).toBe(rank));

  it('betterRank menyimpan rank terbaik', () => {
    expect(betterRank(null, 'C')).toBe('C');
    expect(betterRank('A', 'B')).toBe('A');
    expect(betterRank('B', 'S')).toBe('S');
  });
});

describe('rollDrop', () => {
  it('mengikuti peluang secara statistik dan deterministik per seed', () => {
    const table = [
      { item: 'sayur' as const, chance: 0.2 },
      { item: 'barbel' as const, chance: 0.1 },
    ];
    const rng = mulberry32(42);
    const counts = { sayur: 0, barbel: 0, none: 0 } as Record<string, number>;
    for (let i = 0; i < 20000; i++) counts[rollDrop(rng, table) ?? 'none']! += 1;
    expect(counts.sayur! / 20000).toBeCloseTo(0.2, 1);
    expect(counts.barbel! / 20000).toBeCloseTo(0.1, 1);
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect(Array.from({ length: 10 }, () => rollDrop(a, table))).toEqual(
      Array.from({ length: 10 }, () => rollDrop(b, table)),
    );
  });
});
