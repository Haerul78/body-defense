import { describe, expect, it } from 'vitest';
import { createDefaultSave, migrateSave, SAVE_VERSION } from '../../src/core/save/SaveData';

describe('migrateSave', () => {
  it('mengembalikan default dengan status ok untuk save default', () => {
    const def = createDefaultSave();
    expect(migrateSave(def)).toEqual({ data: def, status: 'ok' });
  });

  it.each([null, undefined, 42, 'x', [], { version: 'satu' }])(
    'reset untuk input rusak: %j',
    (raw) => {
      const r = migrateSave(raw);
      expect(r.status).toBe('reset');
      expect(r.data).toEqual(createDefaultSave());
    },
  );

  it('reset untuk versi masa depan (tidak menebak skema yang belum dikenal)', () => {
    expect(migrateSave({ ...createDefaultSave(), version: SAVE_VERSION + 1 }).status).toBe('reset');
  });

  it('memperbaiki field hilang dan nilai di luar rentang', () => {
    const r = migrateSave({
      version: 1,
      settings: { musicVolume: 3, sfxVolume: -1, language: 'fr' },
      progress: { '1-1': { cleared: true, bestScore: 1200.7, bestRank: 'Z' }, '1-2': 'rusak' },
      immuneMemory: -5,
      unlockedCharacters: ['macrophage', 7, 'macrophage'],
    });
    expect(r.status).toBe('repaired');
    expect(r.data.settings.musicVolume).toBe(1);
    expect(r.data.settings.sfxVolume).toBe(0);
    expect(r.data.settings.language).toBe('id');
    expect(r.data.progress).toEqual({ '1-1': { cleared: true, bestScore: 1200, bestRank: null } });
    expect(r.data.immuneMemory).toBe(0);
    expect(r.data.unlockedCharacters).toEqual(['neutrophil', 'macrophage']);
    expect(r.data.codex).toEqual([]);
  });
});
