import { describe, expect, it } from 'vitest';
import { mixColor } from '../../src/core/color';

describe('mixColor', () => {
  it('ujungnya tepat warna asal dan tujuan', () => {
    expect(mixColor(0x2a0d14, 0x12090d, 0)).toBe(0x2a0d14);
    expect(mixColor(0x2a0d14, 0x12090d, 1)).toBe(0x12090d);
  });

  it('bagian tengah dihitung per kanal', () => {
    expect(mixColor(0x000000, 0xff8040, 0.5)).toBe(0x804020);
  });

  it('t di luar 0..1 dibatasi', () => {
    expect(mixColor(0x102030, 0x405060, -3)).toBe(0x102030);
    expect(mixColor(0x102030, 0x405060, 9)).toBe(0x405060);
  });
});
