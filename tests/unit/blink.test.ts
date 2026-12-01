import { describe, expect, it } from 'vitest';
import { blinkAlpha, HitFlashGate } from '../../src/core/blink';

/** Waktu (ms) saat sprite berubah dari terang ke redup. */
function dimOnsets(durationMs: number): number[] {
  const onsets: number[] = [];
  let previous = 1;
  for (let t = 0; t < durationMs; t++) {
    const alpha = blinkAlpha(t, false);
    if (alpha < 1 && previous === 1) onsets.push(t);
    previous = alpha;
  }
  return onsets;
}

describe('blinkAlpha', () => {
  it('tidak pernah lebih dari 3 kedip dalam jendela 1 detik mana pun', () => {
    const onsets = dimOnsets(10_000);
    for (const start of onsets) {
      expect(onsets.filter((t) => t >= start && t < start + 1000).length).toBeLessThanOrEqual(3);
    }
  });

  it('tetap berkedip: redup dan terang bergantian', () => {
    expect(dimOnsets(2000).length).toBeGreaterThanOrEqual(5);
  });

  it('"Kurangi kilatan": redup tetap, tidak berubah-ubah', () => {
    const values = new Set(Array.from({ length: 2000 }, (_, t) => blinkAlpha(t, true)));
    expect(values.size).toBe(1);
    expect([...values][0]).toBeLessThan(1);
  });
});

describe('HitFlashGate', () => {
  it('peluru beruntun (tiap 50 ms) tidak menghasilkan lebih dari 3 kedip per detik', () => {
    const gate = new HitFlashGate();
    const flashes: number[] = [];
    for (let t = 0; t < 5000; t += 50) if (gate.tryStart(t)) flashes.push(t);
    expect(flashes.length).toBeGreaterThan(5);
    for (const start of flashes) {
      expect(flashes.filter((t) => t >= start && t < start + 1000).length).toBeLessThanOrEqual(3);
    }
  });

  it('reset: sprite dari pool langsung bisa berkedip lagi', () => {
    const gate = new HitFlashGate();
    expect(gate.tryStart(1000)).toBe(true);
    expect(gate.tryStart(1100)).toBe(false);
    gate.reset();
    expect(gate.tryStart(1100)).toBe(true);
  });
});
