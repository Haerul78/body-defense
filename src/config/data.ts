import gameplayRaw from '../data/gameplay.json';
import stagesRaw from '../data/stages.json';
import codexRaw from '../data/codex.json';
import {
  validateCodex,
  validateGameplay,
  validateStages,
  type CodexData,
  type GameplayData,
  type StagesData,
} from '../core/data/schema';

/** Data gameplay tervalidasi (gagal cepat saat modul dimuat bila JSON rusak). */
export const GAMEPLAY: GameplayData = validateGameplay(gameplayRaw);
export const STAGES: StagesData = validateStages(stagesRaw);
export const CODEX: CodexData = validateCodex(codexRaw);
export const STAGE_ORDER = Object.keys(STAGES);
