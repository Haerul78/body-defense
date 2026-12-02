import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import stagesRaw from '../../src/data/stages.json';
import charactersRaw from '../../src/data/characters.json';
import { BossBrain, type BossEvent } from '../../src/core/boss';
import { breathAt, radialPush } from '../../src/core/breath';
import {
  DataError,
  validateCharacters,
  validateGameplay,
  validateStages,
  type BreathDef,
} from '../../src/core/data/schema';
import { inMucus, mucusFactor } from '../../src/core/mucus';
import { isStageOpen, nextStage, worldOf, worldsOf } from '../../src/core/progress';

const data = validateGameplay(gameplayRaw);
const stages = validateStages(stagesRaw);
const chars = validateCharacters(charactersRaw);

const BREATH: BreathDef = {
  calmMs: 6000,
  warningMs: 1200,
  inhaleMs: 3000,
  exhaleMs: 3000,
  rampMs: 700,
  strength: 50,
  enemyFactor: 0.7,
  pickupFactor: 0.8,
};

describe('breathAt', () => {
  it('urutan fase: tenang, peringatan, tarik napas, embus, lalu berulang', () => {
    expect(breathAt(BREATH, 0).phase).toBe('calm');
    expect(breathAt(BREATH, 5999).phase).toBe('calm');
    expect(breathAt(BREATH, 6000).phase).toBe('warning');
    expect(breathAt(BREATH, 7199).phase).toBe('warning');
    expect(breathAt(BREATH, 7200).phase).toBe('inhale');
    expect(breathAt(BREATH, 10_199).phase).toBe('inhale');
    expect(breathAt(BREATH, 10_200).phase).toBe('exhale');
    expect(breathAt(BREATH, 13_199).phase).toBe('exhale');
    expect(breathAt(BREATH, 13_200).phase).toBe('calm'); // satu siklus = 13.200 ms
    expect(breathAt(BREATH, 13_200 * 3 + 6000).phase).toBe('warning');
  });

  it('tarik napas mendorong ke tengah (+), embus keluar (-), tenang dan peringatan 0', () => {
    expect(breathAt(BREATH, 3000).radial).toBe(0);
    expect(breathAt(BREATH, 6600).radial).toBe(0);
    expect(breathAt(BREATH, 8700).radial).toBe(50); // tengah tarik napas, intensitas penuh
    expect(breathAt(BREATH, 11_700).radial).toBe(-50); // tengah embus
  });

  it('naik dan turun bertahap di tepi tiap fase, tidak melompat dari + ke - tanpa nol', () => {
    expect(breathAt(BREATH, 7200).intensity).toBe(0);
    expect(breathAt(BREATH, 7200 + 350).intensity).toBeCloseTo(0.5);
    expect(breathAt(BREATH, 7200 + 700).intensity).toBe(1);
    // Batas tarik napas -> embus: intensitas turun ke 0 lalu naik lagi.
    expect(breathAt(BREATH, 10_199).intensity).toBeLessThan(0.01);
    expect(breathAt(BREATH, 10_200).intensity).toBe(0);
    expect(breathAt(BREATH, 10_199).radial).toBeGreaterThanOrEqual(0);
    expect(breathAt(BREATH, 10_200 + 100).radial).toBeLessThanOrEqual(0);
  });

  it('waktu negatif tetap valid', () => {
    expect(breathAt(BREATH, -1).phase).toBe('exhale');
  });
});

describe('radialPush', () => {
  it('positif menuju pusat, negatif menjauhi, panjang = |radial|', () => {
    const toward = radialPush(100, 0, 0, 0, 50);
    expect(toward.x).toBeCloseTo(-50);
    expect(toward.y).toBeCloseTo(0);
    const away = radialPush(0, 30, 0, 0, -40);
    expect(away.x).toBeCloseTo(0);
    expect(away.y).toBeCloseTo(40);
    const diag = radialPush(30, 40, 0, 0, 10);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(10);
  });

  it('tepat di pusat tidak ada arah: tidak ada dorong', () => {
    expect(radialPush(0, 0, 0, 0, 50)).toEqual({ x: 0, y: 0 });
  });
});

describe('lendir', () => {
  const patches = [{ x: 100, y: 100, r: 40 }];

  it('di dalam genangan (termasuk tepat di tepi) memperlambat; di luar tidak', () => {
    expect(inMucus(patches, 100, 100)).toBe(true);
    expect(inMucus(patches, 140, 100)).toBe(true);
    expect(inMucus(patches, 141, 100)).toBe(false);
    expect(mucusFactor(patches, 120, 100, 0.55)).toBe(0.55);
    expect(mucusFactor(patches, 300, 300, 0.55)).toBe(1);
  });

  it('radius benda ikut dihitung; tanpa genangan tidak ada efek', () => {
    expect(inMucus(patches, 146, 100, 8)).toBe(true);
    expect(inMucus(undefined, 100, 100)).toBe(false);
    expect(inMucus([], 100, 100)).toBe(false);
  });
});

describe('world dan progres', () => {
  it('worldOf dan worldsOf dari id stage', () => {
    expect(worldOf('1-3')).toBe(1);
    expect(worldOf('2-1')).toBe(2);
    expect(worldOf('aneh')).toBe(1);
    expect(worldsOf(['1-1', '1-2', '2-1', '2-2'])).toEqual([1, 2]);
  });

  it('World 2 terbuka tepat setelah 1-3 dimenangkan, berurutan seterusnya', () => {
    const order = Object.keys(stages);
    const done = (...ids: string[]) =>
      Object.fromEntries(ids.map((id) => [id, { cleared: true, bestScore: 1, bestRank: null }]));
    expect(isStageOpen(order, done('1-1', '1-2'), '2-1')).toBe(false);
    expect(isStageOpen(order, done('1-1', '1-2', '1-3'), '2-1')).toBe(true);
    expect(isStageOpen(order, done('1-1', '1-2', '1-3'), '2-2')).toBe(false);
    expect(nextStage(order, '1-3')).toBe('2-1');
    expect(nextStage(order, '2-3')).toBeNull();
  });
});

describe('data World 2', () => {
  it('stage 2-x ada: boss hanya di 2-3, napas di 2-2 dan 2-3, lendir di semuanya', () => {
    expect(stages['2-3']!.boss).toBe('influenzaPrime');
    expect(stages['2-1']!.boss).toBeUndefined();
    expect(Object.keys(stages).filter((k) => stages[k]!.breath)).toEqual(['2-2', '2-3']);
    for (const id of ['2-1', '2-2', '2-3']) expect(stages[id]!.mucus!.length).toBeGreaterThan(0);
    // Napas dan arus darah tidak dipakai bersamaan di stage mana pun.
    for (const s of Object.values(stages)) expect(Boolean(s.breath && s.current)).toBe(false);
  });

  it('musuh baru: Spora Jamur diam (turret) dan Virus Pembelah membelah jadi 2 kokus', () => {
    expect(data.enemies.spore.behavior).toBe('turret');
    expect(data.enemies.spore.speed).toBe(0);
    expect(data.enemies.spore.ranged).toBeDefined();
    expect(data.enemies.splitter.splitInto).toEqual({ kind: 'coccus', count: 2 });
  });

  it('hanya Spora Jamur yang berumur terbatas; umur minimum 3 detik', () => {
    expect(data.enemies.spore.lifetimeMs).toBe(28_000);
    for (const [k, e] of Object.entries(data.enemies)) {
      if (k !== 'spore') expect(e.lifetimeMs, k).toBeUndefined();
    }
    const raw = structuredClone(gameplayRaw) as unknown as {
      enemies: { spore: { lifetimeMs: number } };
    };
    raw.enemies.spore.lifetimeMs = 500;
    expect(() => validateGameplay(raw)).toThrow(/lifetimeMs/);
  });

  it('pembelahan tidak berantai: musuh hasil belah tidak membelah lagi', () => {
    const child = data.enemies[data.enemies.splitter.splitInto!.kind];
    expect(child.splitInto).toBeUndefined();
  });

  it('menolak data napas/lendir yang rusak', () => {
    type Raw = Record<
      string,
      { breath?: Record<string, number>; mucus?: Record<string, number>[] }
    >;
    const mutate = (fn: (r: Raw) => void) => {
      const raw = structuredClone(stagesRaw) as unknown as Raw;
      fn(raw);
      return () => validateStages(raw);
    };
    expect(mutate((r) => (r['2-2']!.breath!.warningMs = 100))).toThrow(DataError);
    expect(mutate((r) => (r['2-2']!.breath!.rampMs = 99_999))).toThrow(/rampMs/);
    expect(mutate((r) => (r['2-1']!.mucus![0]!.r = 2))).toThrow(/\.r/);
    expect(mutate((r) => (r['2-1']!.mucus![0]!.x = 9999))).toThrow(/\.x/);
  });

  it('Sel T: terbuka setelah 2-3, menembus, dan punya Perforin dengan angka masuk akal', () => {
    expect(chars.tcell.unlockStage).toBe('2-3');
    expect(chars.tcell.available).toBe(true);
    expect(chars.tcell.weapon.pierce).toBeGreaterThanOrEqual(1);
    const a = chars.tcell.ability!;
    expect(a.id).toBe('perforin');
    if (a.id === 'perforin') {
      expect(a.damageFactor * chars.tcell.weapon.damageFactor).toBeGreaterThan(2);
      expect(a.cooldownMs).toBeGreaterThanOrEqual(8000);
    }
  });
});

describe('boss Influenza Prime', () => {
  const def = data.bosses.influenzaPrime;
  const run = (ms: number): BossEvent[] => {
    const brain = new BossBrain(def);
    const events: BossEvent[] = [];
    for (let t = 0; t < ms; t += 16) {
      events.push(...brain.update(16, { x: 0, y: 0 }, { x: 100, y: 0 }).events);
    }
    return events;
  };

  it('fase 1 menembakkan spiral setelah telegraf; peluru tersebar sepanjang serangan', () => {
    const events = run(10_000);
    const spiral = events.find((e) => e.type === 'spiral');
    expect(spiral).toBeDefined();
    if (spiral?.type === 'spiral') {
      expect(spiral.count).toBe(18);
      expect(spiral.durationMs).toBe(1200);
    }
    // Telegraf spiral muncul sebelum serangannya.
    const kinds = events
      .filter((e) => e.type === 'step' || e.type === 'spiral')
      .map((e) =>
        e.type === 'step' ? `${e.step.type}:${'attack' in e.step ? e.step.attack : ''}` : 'SPIRAL',
      );
    const i = kinds.indexOf('SPIRAL');
    expect(kinds[i - 1]).toBe('attack:spiral');
    expect(kinds[i - 2]).toBe('telegraph:spiral');
  });

  it('sudut awal tiap spiral bergeser (celah aman berpindah)', () => {
    const offsets = run(30_000)
      .filter((e): e is Extract<BossEvent, { type: 'spiral' }> => e.type === 'spiral')
      .map((e) => e.offset);
    expect(offsets.length).toBeGreaterThanOrEqual(3);
    expect(new Set(offsets.slice(0, 3)).size).toBe(3);
  });

  it('memanggil Virus Pembelah di fase 2 dan batas jumlah ada di data', () => {
    expect(def.summon.enemy).toBe('splitter');
    expect(def.summon.maxAlive).toBeLessThanOrEqual(8);
  });
});
