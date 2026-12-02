import gameplayRaw from '../data/gameplay.json';
import stagesRaw from '../data/stages.json';
import charactersRaw from '../data/characters.json';
import codexRaw from '../data/codex.json';
import codexEnRaw from '../data/codex.en.json';
import idDict from '../data/i18n/id.json';
import enDict from '../data/i18n/en.json';
import {
  validateCharacters,
  validateCodex,
  validateGameplay,
  validateStages,
  type CharactersData,
  type CodexData,
  type GameplayData,
  type StagesData,
} from '../core/data/schema';
import { createTranslator, type Dicts, type Translator } from '../core/i18n';
import type { Language } from '../core/save/SaveData';

/** Data gameplay tervalidasi (gagal cepat saat modul dimuat bila JSON rusak). */
export const GAMEPLAY: GameplayData = validateGameplay(gameplayRaw);
export const STAGES: StagesData = validateStages(stagesRaw);
export const CODEX: CodexData = validateCodex(codexRaw);
export const STAGE_ORDER = Object.keys(STAGES);
export const CHARACTERS: CharactersData = validateCharacters(charactersRaw);

/** Ensiklopedia per bahasa; sumber tiap fakta sama, hanya teksnya yang diterjemahkan. */
export const CODEX_BY_LANG: Record<Language, CodexData> = {
  id: CODEX,
  en: validateCodex(codexEnRaw),
};

export const DICTS: Dicts = { id: idDict, en: enDict };

const translators = new Map<Language, Translator>();
/** Penerjemah satu bahasa (di-cache; kamus tidak berubah selama game berjalan). */
export function translator(lang: Language): Translator {
  let t = translators.get(lang);
  if (!t) {
    t = createTranslator(DICTS, lang);
    translators.set(lang, t);
  }
  return t;
}
