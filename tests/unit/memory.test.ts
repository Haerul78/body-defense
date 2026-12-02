import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import { META_CAP, META_PERK_IDS, validateGameplay } from '../../src/core/data/schema';
import {
  buyPerk,
  memoryEarned,
  metaBonuses,
  nextCost,
  NO_META,
  perkLevel,
  refundAll,
  spentOn,
} from '../../src/core/memory';
import { createDefaultSave, migrateSave } from '../../src/core/save/SaveData';

const meta = validateGameplay(gameplayRaw).meta;
const perk = (id: string) => meta.perks.find((p) => p.id === id)!;

describe('data Memori Imun', () => {
  it('memuat semua peningkatan tepat satu kali dan tidak melewati batas +15%', () => {
    expect(meta.perks.map((p) => p.id).sort()).toEqual([...META_PERK_IDS].sort());
    for (const p of meta.perks) expect(p.amount * p.maxLevel).toBeLessThanOrEqual(META_CAP + 1e-9);
  });

  it('menolak data yang melanggar batas', () => {
    type Raw = { meta: { perks: { id: string; amount: number; maxLevel: number }[] } };
    const mutate = (fn: (raw: Raw) => void) => {
      const raw = structuredClone(gameplayRaw) as Raw;
      fn(raw);
      return () => validateGameplay(raw);
    };
    expect(mutate((r) => (r.meta.perks[0]!.maxLevel = 6))).toThrow(/maksimal 15%/);
    expect(mutate((r) => (r.meta.perks[1]!.id = 'fireRate'))).toThrow(/ganda/);
    expect(mutate((r) => r.meta.perks.pop())).toThrow(/belum ada/);
    expect(mutate((r) => (r.meta.perks[0]!.id = 'bukanPeningkatan'))).toThrow(/salah satu dari/);
  });
});

describe('memoryEarned', () => {
  const earn = { perScore: 100, lossFactor: 0.5, firstClearBonus: 40 };

  it('1 Memori per perScore skor, dibulatkan ke bawah', () => {
    expect(memoryEarned(0, true, false, earn)).toBe(0);
    expect(memoryEarned(99, true, false, earn)).toBe(0);
    expect(memoryEarned(12_345, true, false, earn)).toBe(123);
  });

  it('kalah mendapat lossFactor dan tidak pernah mendapat bonus stage pertama', () => {
    expect(memoryEarned(10_000, false, false, earn)).toBe(50);
    expect(memoryEarned(10_000, false, true, earn)).toBe(50);
  });

  it('bonus pertama kali hanya saat menang dan stage belum pernah dimenangkan', () => {
    expect(memoryEarned(10_000, true, true, earn)).toBe(140);
    expect(memoryEarned(10_000, true, false, earn)).toBe(100);
  });

  it('skor negatif tidak menghasilkan Memori negatif', () => {
    expect(memoryEarned(-500, true, false, earn)).toBe(0);
  });
});

describe('harga dan tingkat', () => {
  it('tingkat ke-n berharga baseCost x n dan berhenti di maxLevel', () => {
    const p = perk('fireRate');
    expect([0, 1, 2, 3, 4].map((l) => nextCost(p, l))).toEqual([30, 60, 90, 120, 150]);
    expect(nextCost(p, p.maxLevel)).toBeNull();
  });

  it('spentOn = jumlah harga tiap tingkat yang sudah dibeli', () => {
    const p = perk('fireRate');
    expect(spentOn(p, 0)).toBe(0);
    expect(spentOn(p, 3)).toBe(30 + 60 + 90);
    expect(spentOn(p, 5)).toBe(450);
  });

  it('tingkat dari save rusak dibatasi ke 0..maxLevel dan bilangan bulat', () => {
    const p = perk('magnet');
    expect(perkLevel({ magnet: 99 }, p)).toBe(p.maxLevel);
    expect(perkLevel({ magnet: -3 }, p)).toBe(0);
    expect(perkLevel({ magnet: 1.9 }, p)).toBe(1);
    expect(perkLevel({ magnet: Number.NaN }, p)).toBe(0);
    expect(perkLevel({}, p)).toBe(0);
  });
});

describe('metaBonuses', () => {
  it('tanpa pembelian tidak ada bonus', () => {
    expect(metaBonuses(meta.perks, {})).toEqual(NO_META);
  });

  it('bonus = tingkat x amount; tidak pernah melewati +15% walau save diubah-ubah', () => {
    const b = metaBonuses(meta.perks, { fireRate: 2, magnet: 3 });
    expect(b.fireRate).toBeCloseTo(0.06);
    expect(b.magnet).toBeCloseTo(0.15);
    const maxed = metaBonuses(
      meta.perks,
      Object.fromEntries(META_PERK_IDS.map((id) => [id, 1000])),
    );
    for (const id of META_PERK_IDS) expect(maxed[id]).toBeLessThanOrEqual(META_CAP + 1e-9);
  });

  it('id tak dikenal di save diabaikan', () => {
    expect(metaBonuses(meta.perks, { hantu: 5 })).toEqual(NO_META);
  });
});

describe('buyPerk', () => {
  it('membeli: saldo berkurang sebesar harga dan tingkat naik satu', () => {
    const r = buyPerk(meta.perks, {}, 100, 'fireRate');
    expect(r).toMatchObject({ ok: true, balance: 70, cost: 30, level: 1, levels: { fireRate: 1 } });
  });

  it('tidak mengubah masukan', () => {
    const levels = Object.freeze({ fireRate: 1 });
    buyPerk(meta.perks, levels, 500, 'fireRate');
    expect(levels).toEqual({ fireRate: 1 });
  });

  it('menolak bila Memori kurang (tepat satu kurang), dan menerima bila tepat cukup', () => {
    expect(buyPerk(meta.perks, {}, 29, 'fireRate')).toEqual({
      ok: false,
      reason: 'poor',
      cost: 30,
    });
    expect(buyPerk(meta.perks, {}, 30, 'fireRate')).toMatchObject({ ok: true, balance: 0 });
  });

  it('menolak bila sudah maksimal dan id tak dikenal', () => {
    const p = perk('magnet');
    expect(buyPerk(meta.perks, { magnet: p.maxLevel }, 9999, 'magnet')).toEqual({
      ok: false,
      reason: 'maxed',
      cost: null,
    });
    expect(buyPerk(meta.perks, {}, 9999, 'hantu')).toMatchObject({ ok: false, reason: 'unknown' });
  });

  it('membeli sampai maksimal tepat menghabiskan jumlah spentOn', () => {
    const p = perk('hitInvuln');
    let levels: Record<string, number> = {};
    let balance = 10_000;
    for (let i = 0; i < p.maxLevel; i++) {
      const r = buyPerk(meta.perks, levels, balance, p.id);
      if (!r.ok) throw new Error('seharusnya bisa dibeli');
      levels = r.levels;
      balance = r.balance;
    }
    expect(10_000 - balance).toBe(spentOn(p, p.maxLevel));
  });
});

describe('refundAll', () => {
  it('mengembalikan semua yang dibelanjakan dan membuka semua peningkatan lagi', () => {
    const levels = { fireRate: 2, magnet: 3 };
    const r = refundAll(meta.perks, levels, 5);
    expect(r.refunded).toBe(30 + 60 + 20 + 40 + 60);
    expect(r.balance).toBe(5 + r.refunded);
    expect(r.levels).toEqual({});
  });

  it('membeli lalu mengembalikan tidak mengubah total Memori (tidak ada kebocoran)', () => {
    let levels: Record<string, number> = {};
    let balance = 700;
    for (const id of ['fireRate', 'fireRate', 'moveSpeed', 'magnet', 'hitInvuln']) {
      const r = buyPerk(meta.perks, levels, balance, id);
      if (r.ok) {
        levels = r.levels;
        balance = r.balance;
      }
    }
    expect(balance).toBeLessThan(700);
    expect(refundAll(meta.perks, levels, balance).balance).toBe(700);
  });

  it('tanpa pembelian: tidak ada yang dikembalikan', () => {
    expect(refundAll(meta.perks, {}, 12)).toEqual({ levels: {}, balance: 12, refunded: 0 });
  });
});

describe('save v2', () => {
  it('save v1 (tanpa perks) bermigrasi dengan saldo dan data lain utuh', () => {
    const v1 = {
      version: 1,
      settings: createDefaultSave().settings,
      progress: { '1-1': { cleared: true, bestScore: 900, bestRank: 'B' } },
      immuneMemory: 77,
      unlockedCharacters: ['neutrophil'],
      codex: ['bacil'],
    };
    const r = migrateSave(v1);
    expect(r.data.version).toBe(2);
    expect(r.data.perks).toEqual({});
    expect(r.data.immuneMemory).toBe(77);
    expect(r.data.progress['1-1']!.bestScore).toBe(900);
    expect(r.data.codex).toEqual(['bacil']);
  });

  it('perks rusak diperbaiki: bukan angka, negatif, nol, dan pecahan', () => {
    const r = migrateSave({
      ...createDefaultSave(),
      perks: { fireRate: 2.9, moveSpeed: -1, magnet: 'x', hitInvuln: 0, dashCooldown: 3 },
    });
    expect(r.data.perks).toEqual({ fireRate: 2, dashCooldown: 3 });
  });

  it('perks bukan objek menjadi kosong', () => {
    expect(migrateSave({ ...createDefaultSave(), perks: [1, 2] }).data.perks).toEqual({});
    expect(migrateSave({ ...createDefaultSave(), perks: 'x' }).data.perks).toEqual({});
  });

  it('save default tetap status ok (dua kali migrasi stabil)', () => {
    const def = createDefaultSave();
    expect(migrateSave(def)).toEqual({ data: def, status: 'ok' });
    expect(migrateSave(migrateSave(def).data).status).toBe('ok');
  });
});
