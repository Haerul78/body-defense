import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import { Health } from '../../src/core/combat';
import { UPGRADE_IDS, validateGameplay } from '../../src/core/data/schema';
import { NO_META } from '../../src/core/memory';
import { mulberry32 } from '../../src/core/rng';
import { shotAngles, UpgradeState } from '../../src/core/upgrades';

const data = validateGameplay(gameplayRaw);
const fresh = () => new UpgradeState(data.upgrades.list);

describe('data upgrade', () => {
  it('memuat semua id tepat satu kali', () => {
    expect(data.upgrades.list.map((u) => u.id).sort()).toEqual([...UPGRADE_IDS].sort());
  });

  it('menolak id ganda, jumlah pecahan, dan pengurangan jeda dash >= 100%', () => {
    type Raw = { upgrades: { list: { id: string; amount: number; maxStacks: number }[] } };
    const mutate = (fn: (raw: Raw) => void) => {
      const raw = structuredClone(gameplayRaw) as Raw;
      fn(raw);
      return () => validateGameplay(raw);
    };
    expect(mutate((r) => (r.upgrades.list[1]!.id = 'fireRate'))).toThrow(/ganda/);
    const find = (r: Raw, id: string) => r.upgrades.list.find((u) => u.id === id)!;
    expect(mutate((r) => (find(r, 'pierce').amount = 0.5))).toThrow(/bilangan bulat/);
    expect(mutate((r) => (find(r, 'dashCooldown').amount = 0.5))).toThrow(/jeda dash/);
  });
});

describe('UpgradeState', () => {
  it('tanpa upgrade, statistik sama dengan data dasar', () => {
    expect(fresh().stats(data)).toEqual({
      fireIntervalMs: data.weapon.fireIntervalMs,
      damage: data.weapon.damage,
      pierce: 0,
      shots: 1,
      spreadDeg: data.upgrades.multishotSpreadDeg,
      bulletRange: data.weapon.bulletRange,
      bulletSpeed: data.weapon.bulletSpeed,
      moveSpeed: data.player.speed,
      magnetRadius: data.pickups.magnetRadius,
      dashCooldownMs: data.player.dash.cooldownMs,
      bonusHp: 0,
      hitInvulnMs: data.player.hitInvulnMs,
    });
  });

  it('bonus permanen dijumlahkan dengan upgrade stage, bukan dikalikan', () => {
    const u = fresh();
    u.take('fireRate'); // +15%
    const meta = {
      ...NO_META,
      fireRate: 0.15,
      moveSpeed: 0.09,
      dashCooldown: 0.06,
      hitInvuln: 0.15,
    };
    const s = u.stats(data, meta);
    expect(s.fireIntervalMs).toBeCloseTo(250 / 1.3); // 1 + 0.15 + 0.15, bukan 1.15 x 1.15
    expect(s.moveSpeed).toBeCloseTo(150 * 1.09);
    expect(s.dashCooldownMs).toBeCloseTo(800 * 0.94);
    expect(s.hitInvulnMs).toBeCloseTo(1150);
    // Tanpa bonus permanen, hasilnya sama dengan sebelum fitur ini ada.
    expect(u.stats(data, NO_META)).toEqual(u.stats(data));
  });

  it('tiap upgrade mengubah tepat statistiknya, menumpuk, dan berhenti di batas', () => {
    const u = fresh();
    for (const def of data.upgrades.list) {
      for (let i = 0; i < def.maxStacks; i++) expect(u.take(def.id)).toBe(true);
      expect(u.take(def.id)).toBe(false);
      expect(u.count(def.id)).toBe(def.maxStacks);
    }
    const s = u.stats(data);
    expect(s.fireIntervalMs).toBeCloseTo(250 / 1.45);
    expect(s.damage).toBe(2);
    expect(s.pierce).toBe(2);
    expect(s.shots).toBe(3);
    expect(s.bulletSpeed).toBeCloseTo(360 * 1.45);
    expect(s.moveSpeed).toBeCloseTo(150 * 1.3);
    expect(s.magnetRadius).toBe(80);
    expect(s.dashCooldownMs).toBeCloseTo(480);
    expect(s.bonusHp).toBe(1);
  });

  it('tawaran: 3 pilihan berbeda, deterministik menurut seed', () => {
    const ids = (seed: number) =>
      fresh()
        .offer(mulberry32(seed), 3)
        .map((d) => d.id);
    expect(new Set(ids(5)).size).toBe(3);
    expect(ids(5)).toEqual(ids(5));
  });

  it('tawaran tidak memuat upgrade yang sudah mentok dan boleh kurang dari 3', () => {
    const u = fresh();
    for (const def of data.upgrades.list.slice(0, -2)) {
      while (u.take(def.id));
    }
    const left = data.upgrades.list.slice(-2).map((d) => d.id);
    for (let seed = 0; seed < 20; seed++) {
      expect(
        u
          .offer(mulberry32(seed), 3)
          .map((d) => d.id)
          .sort(),
      ).toEqual([...left].sort());
    }
  });

  it('ringkasan menyebut tingkat hanya bila lebih dari satu', () => {
    const u = fresh();
    u.take('fireRate');
    u.take('fireRate');
    u.take('maxHp');
    expect(u.summary((id) => `<${id}>`)).toEqual(['<fireRate> x2', '<maxHp>']);
  });
});

describe('shotAngles', () => {
  it('simetris terhadap arah bidik', () => {
    expect(shotAngles(1, 0.2)).toEqual([0]);
    expect(shotAngles(2, 0.2)).toEqual([-0.1, 0.1]);
    expect(shotAngles(3, 0.2)).toEqual([-0.2, 0, 0.2]);
  });
});

describe('hati maksimum', () => {
  it('slot baru langsung terisi, tanpa menyembuhkan luka lama', () => {
    const h = new Health(3, 1000);
    h.damage(2, 0);
    h.raiseMaxHp(1);
    expect([h.hp, h.maxHp]).toEqual([2, 4]);
    expect(h.heal(5)).toBe(2);
  });
});
