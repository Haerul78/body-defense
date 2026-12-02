import { describe, expect, it } from 'vitest';
import charactersRaw from '../../src/data/characters.json';
import {
  AbilityClock,
  phagocytosisHeal,
  phagocytosisTargets,
  type EatTarget,
} from '../../src/core/abilities';
import { DataError, validateCharacters } from '../../src/core/data/schema';

const chars = validateCharacters(charactersRaw);

describe('data kemampuan', () => {
  it('Neutrofil punya NET Trap, Makrofag Fagositosis, Sel T Perforin', () => {
    expect(chars.neutrophil.ability?.id).toBe('net');
    expect(chars.macrophage.ability?.id).toBe('phagocytosis');
    expect(chars.tcell.ability?.id).toBe('perforin');
  });

  it('menolak data kemampuan yang rusak', () => {
    type Raw = Record<string, { ability: Record<string, unknown> | null }>;
    const mutate = (fn: (r: Raw) => void) => {
      const raw = structuredClone(charactersRaw) as unknown as Raw;
      fn(raw);
      return () => validateCharacters(raw);
    };
    expect(mutate((r) => (r.neutrophil!.ability!.id = 'terbang'))).toThrow(DataError);
    expect(mutate((r) => (r.neutrophil!.ability!.slowFactor = 1.5))).toThrow(/slowFactor/);
    expect(mutate((r) => (r.neutrophil!.ability!.cooldownMs = 100))).toThrow(/cooldownMs/);
    expect(mutate((r) => (r.macrophage!.ability!.maxTargets = 0))).toThrow(/maxTargets/);
    expect(mutate((r) => (r.macrophage!.ability!.arcDeg = 400))).toThrow(/arcDeg/);
  });
});

describe('AbilityClock', () => {
  it('siap di awal, tidak siap setelah dipakai, siap lagi tepat setelah jeda', () => {
    const c = new AbilityClock(10_000);
    expect(c.ready(0)).toBe(true);
    c.use(1000);
    expect(c.ready(1000)).toBe(false);
    expect(c.ready(10_999)).toBe(false);
    expect(c.ready(11_000)).toBe(true);
  });

  it('fraction naik linear dari 0 ke 1', () => {
    const c = new AbilityClock(10_000);
    c.use(0);
    expect(c.fraction(0)).toBe(0);
    expect(c.fraction(2500)).toBeCloseTo(0.25);
    expect(c.fraction(10_000)).toBe(1);
    expect(c.fraction(99_999)).toBe(1);
  });

  it('jeda 0 selalu siap', () => {
    const c = new AbilityClock(0);
    c.use(5);
    expect(c.ready(5)).toBe(true);
    expect(c.fraction(5)).toBe(1);
  });
});

describe('phagocytosisTargets', () => {
  const e = (x: number, y: number, hp = 1, edible = true, r = 5): EatTarget => ({
    x,
    y,
    r,
    hp,
    edible,
  });
  // Pemain di (0,0) membidik ke kanan; range 56, busur 140 derajat, HP maks 2, maks 3 target.
  const pick = (targets: EatTarget[], aim: [number, number] = [1, 0]) =>
    phagocytosisTargets(0, 0, aim[0], aim[1], 56, 140, 2, 3, targets);

  it('menelan yang di depan dan dalam jangkauan, mengabaikan yang di belakang', () => {
    expect(pick([e(40, 0), e(-40, 0)])).toEqual([0]);
  });

  it('jangkauan diukur ke tepi target (tepat di batas ikut, di luar tidak)', () => {
    expect(pick([e(61, 0)])).toEqual([0]); // tepi 56
    expect(pick([e(62, 0)])).toEqual([]); // tepi 57
  });

  it('busur: tepi busur ikut, di luar busur tidak', () => {
    const at = (deg: number) =>
      e(Math.cos((deg * Math.PI) / 180) * 40, Math.sin((deg * Math.PI) / 180) * 40);
    expect(pick([at(69)])).toEqual([0]);
    expect(pick([at(71)])).toEqual([]);
    expect(pick([at(-69)])).toEqual([0]);
  });

  it('mengikuti arah bidik', () => {
    expect(pick([e(0, 40)], [0, 1])).toEqual([0]);
    expect(pick([e(0, 40)], [1, 0])).toEqual([]);
  });

  it('menolak musuh berHP > maks dan yang tidak boleh ditelan', () => {
    expect(pick([e(30, 0, 3), e(32, 0, 2), e(34, 0, 1, false)])).toEqual([1]);
  });

  it('paling banyak maxTargets, dari yang terdekat', () => {
    const targets = [e(50, 0), e(20, 0), e(35, 0), e(30, 5), e(25, -5)];
    expect(pick(targets)).toEqual([1, 4, 3]);
  });

  it('target yang menumpuk pemain dianggap di depan; bidikan nol tidak error', () => {
    expect(pick([e(0, 0)])).toEqual([0]);
    expect(pick([e(30, 0)], [0, 0])).toEqual([0]);
  });
});

describe('phagocytosisHeal', () => {
  it('memulihkan 1 hati hanya bila yang ditelan cukup', () => {
    expect(phagocytosisHeal(0, 2)).toBe(0);
    expect(phagocytosisHeal(1, 2)).toBe(0);
    expect(phagocytosisHeal(2, 2)).toBe(1);
    expect(phagocytosisHeal(3, 2)).toBe(1);
  });
});
