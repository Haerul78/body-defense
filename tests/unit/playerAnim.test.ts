import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  eyeFrame,
  PLAYER_ANIM_MS,
  selectPlayerAnim,
  type PlayerAnimInput,
} from '../../src/core/playerAnim';

const base: PlayerAnimInput = {
  now: 1000,
  moving: false,
  spawnUntil: 0,
  hitUntil: 0,
  dashUntil: 0,
  attackUntil: 0,
};

describe('selectPlayerAnim', () => {
  it('idle saat diam, move saat bergerak', () => {
    expect(selectPlayerAnim(base)).toBe('idle');
    expect(selectPlayerAnim({ ...base, moving: true })).toBe('move');
  });

  it('mengikuti prioritas spawn > hit > dash > attack > move', () => {
    const all = {
      ...base,
      moving: true,
      spawnUntil: 2000,
      hitUntil: 2000,
      dashUntil: 2000,
      attackUntil: 2000,
    };
    expect(selectPlayerAnim(all)).toBe('spawn');
    expect(selectPlayerAnim({ ...all, spawnUntil: 0 })).toBe('hit');
    expect(selectPlayerAnim({ ...all, spawnUntil: 0, hitUntil: 0 })).toBe('dash');
    expect(selectPlayerAnim({ ...all, spawnUntil: 0, hitUntil: 0, dashUntil: 0 })).toBe('attack');
  });

  it('durasi animasi sekali-putar sama dengan spesifikasi asset', () => {
    const spec = JSON.parse(readFileSync('docs/assets/specs/char_neutrophil.json', 'utf8')) as {
      animations: { tag: string; durationsMs: number[] }[];
    };
    for (const [tag, ms] of Object.entries(PLAYER_ANIM_MS)) {
      const a = spec.animations.find((x) => x.tag === tag)!;
      expect(a.durationsMs.reduce((s, v) => s + v, 0)).toBe(ms);
    }
  });
});

describe('eyeFrame', () => {
  it.each([
    [1, 0, 0],
    [1, 1, 1],
    [0, 1, 2],
    [-1, 1, 3],
    [-1, 0, 4],
    [-1, -1, 5],
    [0, -1, 6],
    [1, -1, 7],
  ])('arah (%i, %i) -> frame %i', (x, y, frame) => {
    expect(eyeFrame(x, y)).toBe(frame);
  });

  it('selalu dalam 0..7', () => {
    for (let a = -Math.PI; a <= Math.PI; a += 0.05) {
      const f = eyeFrame(Math.cos(a), Math.sin(a));
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(7);
    }
  });
});
