import { describe, expect, it } from 'vitest';
import {
  createMemoryBackend,
  pickBackend,
  SAVE_KEY,
  SaveManager,
  type StorageBackend,
} from '../../src/managers/SaveManager';

const broken: StorageBackend = {
  name: 'indexeddb',
  read: async () => {
    throw new Error('diblokir');
  },
  write: async () => {
    throw new Error('diblokir');
  },
  remove: async () => undefined,
};

describe('SaveManager', () => {
  it('memilih backend yang berfungsi dan jatuh ke memory bila semua gagal', async () => {
    const mem = createMemoryBackend();
    expect(await pickBackend([broken, mem])).toBe(mem);
    expect((await pickBackend([broken])).name).toBe('memory');
  });

  it('menyimpan dan memuat ulang perubahan', async () => {
    const backend = createMemoryBackend();
    const a = await SaveManager.create([backend]);
    await a.update((d) => {
      d.settings.musicVolume = 0.3;
      d.progress['1-1'] = { cleared: true, bestScore: 500, bestRank: 'A' };
    });
    const b = await SaveManager.create([backend]);
    expect(b.current.settings.musicVolume).toBe(0.3);
    expect(b.current.progress['1-1']?.bestRank).toBe('A');
  });

  it('memperbaiki dan menulis ulang save rusak saat dimuat', async () => {
    const backend = createMemoryBackend();
    await backend.write(SAVE_KEY, { version: 1, immuneMemory: -3 });
    const m = await SaveManager.create([backend]);
    expect(m.lastStatus).toBe('repaired');
    expect(((await backend.read(SAVE_KEY)) as { immuneMemory: number }).immuneMemory).toBe(0);
  });

  it('ekspor/impor JSON bolak-balik', async () => {
    const m = await SaveManager.create([createMemoryBackend()]);
    await m.update((d) => void (d.immuneMemory = 42));
    const json = m.exportJson();
    const n = await SaveManager.create([createMemoryBackend()]);
    expect(await n.importJson(json)).toBe('ok');
    expect(n.current.immuneMemory).toBe(42);
  });
});
