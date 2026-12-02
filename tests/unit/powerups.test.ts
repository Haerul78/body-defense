import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import { PICKUP_KINDS, POWERUP_KINDS, validateGameplay } from '../../src/core/data/schema';
import {
  auraHits,
  nearestWithin,
  PowerUps,
  PulseClock,
  steerToward,
} from '../../src/core/powerups';

const data = validateGameplay(gameplayRaw);
const deg = (d: number): number => (d * Math.PI) / 180;

describe('data power-up', () => {
  it('semua jenis ada dan bisa dijatuhkan musuh; total peluang drop tiap musuh <= 1', () => {
    for (const k of POWERUP_KINDS) expect(PICKUP_KINDS).toContain(k);
    const dropped = new Set(Object.values(data.enemies).flatMap((e) => e.drops.map((d) => d.item)));
    for (const k of POWERUP_KINDS) expect(dropped.has(k), `${k} tidak pernah jatuh`).toBe(true);
    for (const e of Object.values(data.enemies)) {
      expect(e.drops.reduce((s, d) => s + d.chance, 0)).toBeLessThanOrEqual(1);
    }
  });

  it('menolak data di luar batas', () => {
    type Raw = { powerups: { durationMs: number; vitaminC: { fireRateFactor: number } } };
    const mutate = (fn: (r: Raw) => void) => {
      const raw = structuredClone(gameplayRaw) as unknown as Raw;
      fn(raw);
      return () => validateGameplay(raw);
    };
    expect(mutate((r) => (r.powerups.durationMs = 10))).toThrow(/durationMs/);
    expect(mutate((r) => (r.powerups.vitaminC.fireRateFactor = 0.5))).toThrow(/fireRateFactor/);
    expect(mutate((r) => (r.powerups.vitaminC.fireRateFactor = 9))).toThrow(/fireRateFactor/);
  });
});

describe('PowerUps', () => {
  it('aktif tepat selama durasi, lalu mati', () => {
    const p = new PowerUps(8000);
    p.activate('vitaminC', 1000);
    expect(p.isActive('vitaminC', 1000)).toBe(true);
    expect(p.isActive('vitaminC', 8999)).toBe(true);
    expect(p.isActive('vitaminC', 9000)).toBe(false);
    expect(p.isActive('fever', 1000)).toBe(false);
  });

  it('mengambil lagi menyegarkan ke durasi penuh dan tidak menumpuk', () => {
    const p = new PowerUps(8000);
    p.activate('antibody', 0);
    p.activate('antibody', 5000);
    expect(p.leftMs('antibody', 5000)).toBe(8000);
    expect(p.isActive('antibody', 12_999)).toBe(true);
    expect(p.isActive('antibody', 13_000)).toBe(false);
  });

  it('beberapa jenis berjalan bersamaan dengan urutan tetap dan sisa waktu masing-masing', () => {
    const p = new PowerUps(8000);
    p.activate('fever', 0);
    p.activate('vitaminC', 4000);
    expect(p.active(4000)).toEqual([
      { kind: 'vitaminC', left: 1 },
      { kind: 'fever', left: 0.5 },
    ]);
    expect(p.active(8000).map((a) => a.kind)).toEqual(['vitaminC']);
  });

  it('clear mematikan semuanya', () => {
    const p = new PowerUps(8000);
    p.activate('fever', 0);
    p.clear();
    expect(p.active(1)).toEqual([]);
  });
});

describe('nearestWithin', () => {
  const t = (x: number, y: number, r = 0) => ({ x, y, r });

  it('memilih yang terdekat, mengukur ke tepi target', () => {
    // Target besar di (100,0) r=40 -> tepi di 60; target kecil di (70,0) -> tepi di 70.
    expect(nearestWithin(0, 0, [t(70, 0), t(100, 0, 40)], 200)).toBe(1);
  });

  it('di luar jangkauan: -1; tepat di batas: ikut', () => {
    expect(nearestWithin(0, 0, [t(141, 0)], 140)).toBe(-1);
    expect(nearestWithin(0, 0, [t(140, 0)], 140)).toBe(0);
    expect(nearestWithin(0, 0, [], 140)).toBe(-1);
  });
});

describe('steerToward', () => {
  it('laju tetap dan membelok paling banyak maxTurn', () => {
    const v = steerToward(100, 0, 0, 0, 0, 100, deg(10)); // target di atas (sudut 90 derajat)
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(100);
    expect(Math.atan2(v.y, v.x)).toBeCloseTo(deg(10));
  });

  it('tidak melewati target bila selisihnya lebih kecil dari batas putar', () => {
    const v = steerToward(100, 0, 0, 0, 100, 10, deg(45)); // selisih sekitar 5,7 derajat
    expect(Math.atan2(v.y, v.x)).toBeCloseTo(Math.atan2(10, 100));
  });

  it('memilih sisi putar terpendek, termasuk melewati batas 180 derajat', () => {
    // Arah -170 derajat, target di 170 derajat: selisih terpendek 20 derajat lewat -180.
    const have = deg(-170);
    const want = deg(170);
    const v = steerToward(
      Math.cos(have) * 50,
      Math.sin(have) * 50,
      0,
      0,
      Math.cos(want),
      Math.sin(want),
      deg(5),
    );
    // Membelok ke -175 derajat (menjauhi 0), bukan memutar lewat 0.
    expect(Math.atan2(v.y, v.x)).toBeCloseTo(deg(-175));
  });

  it('kecepatan nol tetap nol, dan target tepat di depan tidak mengubah arah', () => {
    expect(steerToward(0, 0, 0, 0, 5, 5, 1)).toEqual({ x: 0, y: 0 });
    const v = steerToward(30, 0, 0, 0, 90, 0, deg(20));
    expect(v.x).toBeCloseTo(30);
    expect(v.y).toBeCloseTo(0);
  });
});

describe('auraHits', () => {
  it('musuh yang tepinya masuk radius terkena; yang di luar tidak', () => {
    const targets = [
      { x: 40, y: 0, r: 5 }, // tepi 35
      { x: 50, y: 0, r: 5 }, // tepi 45 -> masuk (radius 46)
      { x: 52, y: 0, r: 5 }, // tepi 47 -> keluar
      { x: 0, y: -10, r: 8 }, // dekat
    ];
    expect(auraHits(0, 0, 46, targets)).toEqual([0, 1, 3]);
  });
});

describe('PulseClock', () => {
  it('berdenyut segera saat aktif, lalu tiap interval', () => {
    const c = new PulseClock(450);
    expect(c.due(1000, true)).toBe(true);
    expect(c.due(1100, true)).toBe(false);
    expect(c.due(1449, true)).toBe(false);
    expect(c.due(1450, true)).toBe(true);
  });

  it('mati lalu aktif lagi: berdenyut segera (tidak mewarisi jadwal lama)', () => {
    const c = new PulseClock(450);
    c.due(0, true);
    expect(c.due(100, false)).toBe(false);
    expect(c.due(200, true)).toBe(true);
  });
});
