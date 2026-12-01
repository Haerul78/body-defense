import { describe, expect, it } from 'vitest';
import { isStageOpen, nextStage } from '../../src/core/progress';

const ORDER = ['1-1', '1-2', '1-3'];
const won = { cleared: true, bestScore: 1, bestRank: null };
const open = (progress: Record<string, typeof won>) =>
  ORDER.filter((id) => isStageOpen(ORDER, progress, id));

describe('buka stage', () => {
  it('berurutan: hanya menang yang membuka stage berikutnya', () => {
    expect(open({})).toEqual(['1-1']);
    expect(open({ '1-1': won })).toEqual(['1-1', '1-2']);
    expect(open({ '1-1': won, '1-2': won })).toEqual(ORDER);
    expect(open({ '1-1': { ...won, cleared: false } })).toEqual(['1-1']);
  });

  it('stage yang sudah dimenangkan tetap terbuka (mis. menang lewat "Tes Boss")', () => {
    expect(open({ '1-3': won })).toEqual(['1-1', '1-3']);
  });

  it('id tidak dikenal tidak terbuka', () => {
    expect(isStageOpen(ORDER, {}, '9-9')).toBe(false);
  });

  it('stage berikutnya; null di ujung', () => {
    expect(nextStage(ORDER, '1-1')).toBe('1-2');
    expect(nextStage(ORDER, '1-3')).toBeNull();
    expect(nextStage(ORDER, '9-9')).toBeNull();
  });
});
