import { del, get, set } from 'idb-keyval';
import {
  createDefaultSave,
  migrateSave,
  type MigrateStatus,
  type SaveData,
} from '../core/save/SaveData';

export interface StorageBackend {
  readonly name: 'indexeddb' | 'localstorage' | 'memory';
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

export const SAVE_KEY = 'body-defense:save';

export const idbBackend: StorageBackend = {
  name: 'indexeddb',
  read: (key) => get(key),
  write: (key, value) => set(key, value),
  remove: (key) => del(key),
};

export const localStorageBackend: StorageBackend = {
  name: 'localstorage',
  read: async (key) => {
    const s = globalThis.localStorage?.getItem(key);
    return s == null ? undefined : (JSON.parse(s) as unknown);
  },
  write: async (key, value) => globalThis.localStorage.setItem(key, JSON.stringify(value)),
  remove: async (key) => globalThis.localStorage.removeItem(key),
};

export function createMemoryBackend(): StorageBackend {
  const store = new Map<string, unknown>();
  return {
    name: 'memory',
    read: async (key) => structuredClone(store.get(key)),
    write: async (key, value) => void store.set(key, structuredClone(value)),
    remove: async (key) => void store.delete(key),
  };
}

/** Memilih backend pertama yang benar-benar bisa menulis lalu membaca kembali. */
export async function pickBackend(candidates: StorageBackend[]): Promise<StorageBackend> {
  const probeKey = `${SAVE_KEY}:probe`;
  for (const b of candidates) {
    try {
      await b.write(probeKey, 1);
      const ok = (await b.read(probeKey)) === 1;
      await b.remove(probeKey);
      if (ok) return b;
    } catch {
      // Backend diblokir (mode privat, kuota, dsb.) -> coba berikutnya.
    }
  }
  return createMemoryBackend();
}

export class SaveManager {
  private data: SaveData = createDefaultSave();
  lastStatus: MigrateStatus = 'ok';

  constructor(readonly backend: StorageBackend) {}

  static async create(candidates?: StorageBackend[]): Promise<SaveManager> {
    const backend = await pickBackend(candidates ?? [idbBackend, localStorageBackend]);
    const mgr = new SaveManager(backend);
    await mgr.load();
    return mgr;
  }

  get current(): Readonly<SaveData> {
    return this.data;
  }

  async load(): Promise<SaveData> {
    let raw: unknown;
    try {
      raw = await this.backend.read(SAVE_KEY);
    } catch {
      raw = undefined;
    }
    if (raw === undefined) {
      this.data = createDefaultSave();
      this.lastStatus = 'ok';
      return this.data;
    }
    const { data, status } = migrateSave(raw);
    this.data = data;
    this.lastStatus = status;
    if (status !== 'ok') await this.save();
    return this.data;
  }

  async update(mutator: (draft: SaveData) => void): Promise<SaveData> {
    const draft = structuredClone(this.data);
    mutator(draft);
    this.data = migrateSave(draft).data;
    await this.save();
    return this.data;
  }

  async save(): Promise<void> {
    await this.backend.write(SAVE_KEY, this.data);
  }

  async reset(): Promise<void> {
    this.data = createDefaultSave();
    await this.save();
  }

  exportJson(): string {
    return JSON.stringify(this.data, null, 2);
  }

  async importJson(json: string): Promise<MigrateStatus> {
    const { data, status } = migrateSave(JSON.parse(json) as unknown);
    this.data = data;
    await this.save();
    return status;
  }
}
