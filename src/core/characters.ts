/**
 * Sel imun yang bisa dimainkan dan cara membukanya (GDD §3.5, §3.11) — logika murni.
 * Angka tiap sel ada di `src/data/characters.json`.
 */
import type { CharacterDef, CharacterId, CharactersData } from './data/schema';
import type { StageProgress } from './save/SaveData';

/** Sel tanpa perubahan apa pun; dasar untuk Neutrofil dan untuk test yang tidak peduli sel. */
export const BASE_CHARACTER: CharacterDef = {
  id: 'neutrophil',
  available: true,
  unlockStage: null,
  ability: null,
  maxHpBonus: 0,
  radius: 9,
  moveSpeedFactor: 1,
  fireIntervalFactor: 1,
  weapon: { shots: 1, rangeFactor: 1, damageFactor: 1, pierce: 0 },
};

type Progress = Readonly<Record<string, StageProgress>>;

/** Terbuka bila tersedia dan syarat stage-nya sudah dimenangkan (tanpa syarat = terbuka). */
export function meetsUnlock(def: CharacterDef, progress: Progress): boolean {
  if (!def.available) return false;
  return def.unlockStage === null || progress[def.unlockStage]?.cleared === true;
}

/** Sel yang syaratnya baru terpenuhi dan belum tercatat di save (urut menurut data). */
export function newlyUnlocked(
  defs: CharactersData,
  progress: Progress,
  alreadyUnlocked: readonly string[],
): CharacterId[] {
  return (Object.values(defs) as CharacterDef[])
    .filter((d) => meetsUnlock(d, progress) && !alreadyUnlocked.includes(d.id))
    .map((d) => d.id);
}

/** Sel yang boleh dimainkan: tersedia dan sudah tercatat terbuka. */
export function isPlayable(def: CharacterDef, unlocked: readonly string[]): boolean {
  return def.available && unlocked.includes(def.id);
}
