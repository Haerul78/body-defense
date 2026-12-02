import { describe, expect, it } from 'vitest';
import gameplayRaw from '../../src/data/gameplay.json';
import stagesRaw from '../../src/data/stages.json';
import { DataError, validateGameplay, validateStages } from '../../src/core/data/schema';

describe('data gameplay', () => {
  it('file data project valid', () => {
    const g = validateGameplay(gameplayRaw);
    const s = validateStages(stagesRaw);
    expect(Object.keys(s)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3']);
    expect(g.enemies.influenza.ranged).toBeDefined();
  });

  it('pesan error menyebut path field yang rusak', () => {
    const bad = structuredClone(gameplayRaw) as { enemies: { bacil: { hp: number } } };
    bad.enemies.bacil.hp = 0;
    expect(() => validateGameplay(bad)).toThrow(new DataError('enemies.bacil.hp: minimal 1'));
  });

  it('menolak total peluang drop > 1 dan musuh tak dikenal di stage', () => {
    const bad = structuredClone(gameplayRaw) as { enemies: { coccus: { drops: unknown[] } } };
    bad.enemies.coccus.drops = [
      { item: 'sayur', chance: 0.7 },
      { item: 'barbel', chance: 0.5 },
    ];
    expect(() => validateGameplay(bad)).toThrow(/total peluang/);
    const badStage = structuredClone(stagesRaw) as Record<
      string,
      { waves: { spawns: { enemy: string }[] }[] }
    >;
    badStage['1-1']!.waves[0]!.spawns[0]!.enemy = 'naga';
    expect(() => validateStages(badStage)).toThrow(/stages\.1-1\.waves\[0\]\.spawns\[0\]\.enemy/);
  });

  it('kurva kesulitan World 1 naik antar stage (jumlah musuh)', () => {
    const s = validateStages(stagesRaw);
    const total = (id: string) =>
      s[id]!.waves.flatMap((w) => w.spawns).reduce((n, g) => n + g.count, 0);
    expect(total('1-1')).toBeLessThan(total('1-2'));
    expect(total('1-2')).toBeLessThan(total('1-3'));
  });
});
