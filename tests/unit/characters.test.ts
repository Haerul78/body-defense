import { describe, expect, it } from 'vitest';
import charactersRaw from '../../src/data/characters.json';
import gameplayRaw from '../../src/data/gameplay.json';
import stagesRaw from '../../src/data/stages.json';
import { BASE_CHARACTER, isPlayable, meetsUnlock, newlyUnlocked } from '../../src/core/characters';
import {
  CHARACTER_IDS,
  DataError,
  validateCharacters,
  validateGameplay,
} from '../../src/core/data/schema';
import { UpgradeState } from '../../src/core/upgrades';

const chars = validateCharacters(charactersRaw);
const data = validateGameplay(gameplayRaw);
const cleared = (...ids: string[]) =>
  Object.fromEntries(ids.map((id) => [id, { cleared: true, bestScore: 1, bestRank: null }]));

describe('data sel imun', () => {
  it('memuat semua sel; Neutrofil terbuka sejak awal dan sama dengan sel dasar', () => {
    expect(Object.keys(chars)).toEqual([...CHARACTER_IDS]);
    expect({ ...chars.neutrophil, ability: null }).toEqual(BASE_CHARACTER);
  });

  it('syarat stage menunjuk stage yang benar-benar ada', () => {
    for (const c of Object.values(chars)) {
      if (c.unlockStage !== null) expect(Object.keys(stagesRaw), c.id).toContain(c.unlockStage);
    }
  });

  it('menolak data rusak', () => {
    const mutate = (fn: (raw: Record<string, Record<string, unknown>>) => void) => {
      const raw = structuredClone(charactersRaw) as unknown as Record<
        string,
        Record<string, unknown>
      >;
      fn(raw);
      return () => validateCharacters(raw);
    };
    expect(mutate((r) => delete r.macrophage)).toThrow(DataError);
    expect(mutate((r) => (r.neutrophil!.available = false))).toThrow(/terbuka sejak awal/);
    expect(mutate((r) => (r.neutrophil!.unlockStage = '1-1'))).toThrow(/terbuka sejak awal/);
    expect(mutate((r) => (r.macrophage!.maxHpBonus = 9))).toThrow(/maxHpBonus/);
    expect(mutate((r) => (r.macrophage!.fireIntervalFactor = 0))).toThrow(/fireIntervalFactor/);
    expect(mutate((r) => (r.hantu = {}))).toThrow(/tidak dikenal/);
  });
});

describe('syarat membuka', () => {
  it('Makrofag terbuka hanya setelah stage 1-3 dimenangkan', () => {
    expect(meetsUnlock(chars.macrophage, {})).toBe(false);
    expect(meetsUnlock(chars.macrophage, cleared('1-1', '1-2'))).toBe(false);
    expect(meetsUnlock(chars.macrophage, cleared('1-3'))).toBe(true);
  });

  it('stage yang ada di progres tetapi belum dimenangkan tidak dihitung', () => {
    const progress = { '1-3': { cleared: false, bestScore: 9000, bestRank: null } };
    expect(meetsUnlock(chars.macrophage, progress)).toBe(false);
  });

  it('Sel T terbuka hanya setelah 2-3 dimenangkan (bukan setelah World 1)', () => {
    expect(meetsUnlock(chars.tcell, cleared('1-1', '1-2', '1-3'))).toBe(false);
    expect(meetsUnlock(chars.tcell, cleared('2-3'))).toBe(true);
  });

  it('newlyUnlocked: hanya yang baru, tidak mengulang yang sudah tercatat', () => {
    expect(newlyUnlocked(chars, {}, ['neutrophil'])).toEqual([]);
    expect(newlyUnlocked(chars, cleared('1-3'), ['neutrophil'])).toEqual(['macrophage']);
    expect(newlyUnlocked(chars, cleared('1-3'), ['neutrophil', 'macrophage'])).toEqual([]);
    // Save lama tanpa Neutrofil tercatat: Neutrofil pun dianggap baru.
    expect(newlyUnlocked(chars, cleared('1-3'), [])).toEqual(['neutrophil', 'macrophage']);
  });

  it('isPlayable: butuh tersedia DAN tercatat terbuka', () => {
    expect(isPlayable(chars.macrophage, ['neutrophil'])).toBe(false);
    expect(isPlayable(chars.macrophage, ['neutrophil', 'macrophage'])).toBe(true);
    expect(isPlayable(chars.tcell, ['neutrophil'])).toBe(false);
    expect(isPlayable(chars.tcell, ['tcell'])).toBe(true);
    // Sel yang ditandai belum tersedia tidak pernah bisa dimainkan, walau tercatat terbuka.
    expect(isPlayable({ ...chars.tcell, available: false }, ['tcell'])).toBe(false);
  });
});

describe('stat per sel', () => {
  const fresh = () => new UpgradeState(data.upgrades.list);

  it('Neutrofil menghasilkan stat yang sama dengan sebelum ada sel lain', () => {
    expect(fresh().stats(data, undefined, chars.neutrophil)).toEqual(fresh().stats(data));
    const s = fresh().stats(data, undefined, chars.neutrophil);
    expect([s.shots, s.spreadDeg, s.bulletRange]).toEqual([1, 12, 170]);
  });

  it('Makrofag: 3 granula, jarak pendek, lebih lambat menembak dan bergerak', () => {
    const base = fresh().stats(data);
    const s = fresh().stats(data, undefined, chars.macrophage);
    expect(s.shots).toBe(3);
    expect(s.spreadDeg).toBe(22);
    expect(s.bulletRange).toBeCloseTo(170 * 0.55);
    expect(s.fireIntervalMs).toBeCloseTo(base.fireIntervalMs * 1.2);
    expect(s.moveSpeed).toBeCloseTo(base.moveSpeed * 0.9);
    expect(s.damage).toBe(base.damage);
  });

  it('upgrade menambah di atas pola sel: Tembakan Ganda x2 pada Makrofag = 5 granula', () => {
    const u = fresh();
    u.take('multishot');
    u.take('multishot');
    expect(u.stats(data, undefined, chars.macrophage).shots).toBe(5);
    expect(u.stats(data).shots).toBe(3);
  });

  it('pengali sel berlaku bersama upgrade dan Memori (laju tembak)', () => {
    const u = fresh();
    u.take('fireRate'); // +15%
    const meta = { fireRate: 0.15, moveSpeed: 0, dashCooldown: 0, magnet: 0, hitInvuln: 0 };
    const s = u.stats(data, meta, chars.macrophage);
    expect(s.fireIntervalMs).toBeCloseTo((250 / 1.3) * 1.2);
  });
});
