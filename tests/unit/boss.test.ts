import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import stagesRaw from '../../src/data/stages.json';
import { BossBrain, type BossEvent } from '../../src/core/boss';
import { currentAt } from '../../src/core/current';
import {
  MIN_TELEGRAPH_MS,
  validateGameplay,
  validateStages,
  type CurrentDef,
} from '../../src/core/data/schema';

const def = validateGameplay(gameplayRaw).bosses.sepsis;
const self = { x: 100, y: 100 };
const player = { x: 300, y: 100 };

/** Menjalankan otak boss dengan langkah 16 ms; mengumpulkan event beserta waktunya. */
function run(brain: BossBrain, ms: number): { at: number; ev: BossEvent }[] {
  const out: { at: number; ev: BossEvent }[] = [];
  for (let t = 0; t < ms; t += 16) {
    for (const ev of brain.update(16, self, player).events) out.push({ at: t, ev });
  }
  return out;
}

const startFight = (): BossBrain => {
  const b = new BossBrain(def);
  run(b, def.introMs + 32);
  return b;
};

describe('BossBrain', () => {
  it('kebal & diam selama intro', () => {
    const b = new BossBrain(def);
    expect(b.damage(10)).toBe('ignored');
    const tick = b.update(16, self, player);
    expect([tick.vx, tick.vy]).toEqual([0, 0]);
    run(b, def.introMs);
    expect(b.mode).toBe('fight');
    expect(b.damage(1)).toBe('hit');
    expect(b.hp).toBe(def.hp - 1);
  });

  it('fase tidak bisa dilompati walau damage sangat besar, dan kebal saat transisi', () => {
    const b = startFight();
    expect(b.damage(9999)).toBe('phase');
    expect(b.phase).toBe(1);
    expect(b.hp).toBe(Math.ceil(def.hp * def.phaseThresholds[0]!));
    expect(b.damage(9999)).toBe('ignored');
    run(b, def.transitionMs + 32);
    expect(b.damage(9999)).toBe('phase');
    expect(b.phase).toBe(2);
    run(b, def.transitionMs + 32);
    expect(b.damage(9999)).toBe('dead');
    expect(b.hp).toBe(0);
    expect(b.update(16, self, player)).toEqual({ vx: 0, vy: 0, events: [] });
  });

  it('setiap serangan didahului telegrafnya minimal 500 ms (semua fase)', () => {
    const b = startFight();
    for (let phase = 0; phase < 3; phase++) {
      const events = run(b, 20000);
      let attacks = 0;
      let lastTelegraph: { at: number; attack: string } | null = null;
      for (const { at, ev } of events) {
        if (ev.type !== 'step') continue;
        if (ev.step.type === 'telegraph') lastTelegraph = { at, attack: ev.step.attack };
        if (ev.step.type === 'attack' && lastTelegraph) {
          attacks++;
          expect(ev.step.attack).toBe(lastTelegraph.attack);
          expect(at - lastTelegraph.at).toBeGreaterThanOrEqual(MIN_TELEGRAPH_MS);
        }
      }
      expect(attacks).toBeGreaterThan(1);
      if (phase < 2) {
        b.damage(9999);
        run(b, def.transitionMs + 32);
      }
    }
  });

  it('fase 1 hanya cincin; fase 2 memanggil kawanan; fase 3 dash + cincin rapat', () => {
    const b = startFight();
    const collect = (): Set<string> => {
      const s = new Set<string>();
      for (const { ev } of run(b, 20000)) {
        if (ev.type === 'ring') s.add(`ring${ev.count}`);
        if (ev.type === 'summon') s.add('summon');
        if (ev.type === 'step' && ev.step.type === 'attack' && ev.step.attack === 'dash') {
          s.add('dash');
        }
      }
      return s;
    };
    expect([...collect()]).toEqual(['ring8']);
    b.damage(9999);
    expect([...collect()].sort()).toEqual(['ring8', 'summon']);
    b.damage(9999);
    expect([...collect()].sort()).toEqual(['dash', 'ring16']);
  });

  it('arah dash dikunci saat telegraf: pemain yang menghindar tidak diikuti', () => {
    const b = startFight();
    b.damage(9999);
    run(b, def.transitionMs + 32);
    b.damage(9999);
    const target = { x: 300, y: 100 };
    for (let i = 0; i < 200 && b.step?.type !== 'telegraph'; i++) b.update(16, self, target);
    expect(b.dashDir.x).toBeCloseTo(1);
    let tick = b.update(16, self, { x: 100, y: 400 });
    for (let i = 0; i < 200 && b.step?.type !== 'attack'; i++) {
      tick = b.update(16, self, { x: 100, y: 400 });
    }
    expect(tick.vx).toBeCloseTo(def.dashSpeed);
    expect(tick.vy).toBeCloseTo(0);
  });

  it('boss selalu lebih lambat dari pemain saat mengejar', () => {
    const speed = validateGameplay(gameplayRaw).player.speed;
    for (const p of def.phases) expect(p.speed).toBeLessThan(speed);
  });
});

describe('validasi data boss', () => {
  const mutate = (fn: (steps: Record<string, unknown>[]) => void) => {
    const bad = structuredClone(gameplayRaw) as unknown as {
      bosses: { sepsis: { phases: { steps: Record<string, unknown>[] }[] } };
    };
    fn(bad.bosses.sepsis.phases[0]!.steps);
    return () => validateGameplay(bad);
  };

  it('menolak serangan tanpa telegraf, telegraf terlalu singkat, dan fase tanpa jeda', () => {
    expect(mutate((s) => s.splice(1, 1))).toThrow(/didahului telegrafnya/);
    expect(mutate((s) => (s[1]!.ms = 200))).toThrow(/telegraf minimal 500/);
    expect(mutate((s) => s.pop())).toThrow(/jeda rentan/);
  });

  it('boss hanya di stage terakhir tiap world (1-3, 2-3); arus di 1-2 dan 1-3', () => {
    const s = validateStages(stagesRaw);
    expect(
      Object.entries(s)
        .filter(([, v]) => v.boss)
        .map(([k]) => k),
    ).toEqual(['1-3', '2-3']);
    expect(
      Object.entries(s)
        .filter(([, v]) => v.current)
        .map(([k]) => k),
    ).toEqual(['1-2', '1-3']);
  });
});

describe('currentAt', () => {
  const c: CurrentDef = {
    direction: -1,
    strength: 60,
    calmMs: 5000,
    warningMs: 1000,
    surgeMs: 4000,
    rampMs: 500,
    enemyFactor: 0.7,
    pickupFactor: 0.8,
  };

  it('siklus tenang -> peringatan -> deras, lalu berulang', () => {
    expect(currentAt(c, 0).phase).toBe('calm');
    expect(currentAt(c, 5000).phase).toBe('warning');
    expect(currentAt(c, 6000).phase).toBe('surge');
    expect(currentAt(c, 10000).phase).toBe('calm');
    expect(currentAt(c, 16000).phase).toBe('surge');
  });

  it('dorongan naik & turun bertahap dan searah', () => {
    expect(currentAt(c, 4999).vx).toBe(0);
    expect(currentAt(c, 6250).vx).toBeCloseTo(-30);
    expect(currentAt(c, 8000).vx).toBeCloseTo(-60);
    expect(currentAt(c, 9750).vx).toBeCloseTo(-30);
  });

  it('arus lebih lemah dari kecepatan pemain di semua stage', () => {
    const speed = validateGameplay(gameplayRaw).player.speed;
    for (const s of Object.values(validateStages(stagesRaw))) {
      if (s.current) expect(s.current.strength).toBeLessThan(speed / 2);
    }
  });
});
