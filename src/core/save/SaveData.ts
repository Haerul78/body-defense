/**
 * Skema save & migrasi (logika murni, tanpa Phaser/DOM) — TDR-09.
 * Naikkan SAVE_VERSION dan tambahkan langkah di `migrateSave` setiap kali skema berubah.
 */
export const SAVE_VERSION = 2;

export type Language = 'id' | 'en';
export type Rank = 'S' | 'A' | 'B' | 'C';

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  screenShake: boolean;
  reduceFlashes: boolean;
  language: Language;
}

export interface StageProgress {
  cleared: boolean;
  bestScore: number;
  bestRank: Rank | null;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  settings: Settings;
  progress: Record<string, StageProgress>;
  /** Saldo Memori Imun yang belum dibelanjakan. */
  immuneMemory: number;
  /** Tingkat tiap peningkatan permanen (id -> tingkat); yang belum dibeli tidak ada. Sejak v2. */
  perks: Record<string, number>;
  unlockedCharacters: string[];
  codex: string[];
}

export type MigrateStatus = 'ok' | 'repaired' | 'reset';

export interface MigrateResult {
  data: SaveData;
  status: MigrateStatus;
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: {
      musicVolume: 0.7,
      sfxVolume: 0.8,
      screenShake: true,
      reduceFlashes: false,
      language: 'id',
    },
    progress: {},
    immuneMemory: 0,
    perks: {},
    unlockedCharacters: ['neutrophil'],
    codex: [],
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const clamp01 = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

const nonNegInt = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;

const stringArray = (v: unknown, fallback: string[]): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : fallback;

const RANKS: readonly Rank[] = ['S', 'A', 'B', 'C'];

/**
 * Mengubah data mentah (dari storage) menjadi SaveData valid.
 * - Bukan objek, atau versi tidak dikenal/lebih baru => reset ke default.
 * - Field hilang atau rusak => diisi default, status 'repaired'.
 */
export function migrateSave(raw: unknown): MigrateResult {
  const def = createDefaultSave();
  if (!isRecord(raw)) return { data: def, status: 'reset' };
  if (typeof raw.version !== 'number' || raw.version > SAVE_VERSION || raw.version < 1) {
    return { data: def, status: 'reset' };
  }

  // v1 -> v2: field `perks` ditambahkan. Save v1 tidak punya, sehingga terisi `{}` di bawah.
  // Langkah migrasi berikutnya ditambahkan di sini.

  const s = isRecord(raw.settings) ? raw.settings : {};
  const settings: Settings = {
    musicVolume: clamp01(s.musicVolume, def.settings.musicVolume),
    sfxVolume: clamp01(s.sfxVolume, def.settings.sfxVolume),
    screenShake: typeof s.screenShake === 'boolean' ? s.screenShake : def.settings.screenShake,
    reduceFlashes:
      typeof s.reduceFlashes === 'boolean' ? s.reduceFlashes : def.settings.reduceFlashes,
    language: s.language === 'en' || s.language === 'id' ? s.language : def.settings.language,
  };

  const progress: Record<string, StageProgress> = {};
  if (isRecord(raw.progress)) {
    for (const [stageId, p] of Object.entries(raw.progress)) {
      if (!isRecord(p)) continue;
      progress[stageId] = {
        cleared: p.cleared === true,
        bestScore: nonNegInt(p.bestScore, 0),
        bestRank: RANKS.includes(p.bestRank as Rank) ? (p.bestRank as Rank) : null,
      };
    }
  }

  const perks: Record<string, number> = {};
  if (isRecord(raw.perks)) {
    for (const [id, level] of Object.entries(raw.perks)) {
      const n = nonNegInt(level, 0);
      if (n > 0) perks[id] = n;
    }
  }

  const unlocked = stringArray(raw.unlockedCharacters, def.unlockedCharacters);
  if (!unlocked.includes('neutrophil')) unlocked.unshift('neutrophil');

  const data: SaveData = {
    version: SAVE_VERSION,
    settings,
    progress,
    immuneMemory: nonNegInt(raw.immuneMemory, 0),
    perks,
    unlockedCharacters: unlocked,
    codex: stringArray(raw.codex, []),
  };

  const repaired = JSON.stringify(data) !== JSON.stringify(raw);
  return { data, status: repaired ? 'repaired' : 'ok' };
}
