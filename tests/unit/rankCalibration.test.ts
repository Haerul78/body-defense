import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import stagesRaw from '../../src/data/stages.json';
import { validateStages } from '../../src/core/data/schema';

/**
 * Menjaga ambang rank tetap sejalan dengan data bot playtest (docs/qa/data). Bot lebih unggul dari
 * manusia (bidikan sempurna), jadi S harus bisa dicapai bot tetapi tidak remeh baginya:
 * S di antara 75% dan 100% rata-rata skor bot, dan semua run bot yang menang mendapat S.
 */
interface BotRun {
  /** Data lama tidak punya field ini: berarti Neutrofil. */
  character?: string;
  stageId: string;
  win: boolean;
  score: number;
}

const DIR = join('docs', 'qa', 'data');
const runs: BotRun[] = readdirSync(DIR)
  .filter((f) => f.startsWith('bot-playtest-') && f.endsWith('.jsonl'))
  .flatMap((f) =>
    readFileSync(join(DIR, f), 'utf8')
      .split('\n')
      .filter((l) => l.trim() !== '')
      .map((l) => JSON.parse(l) as BotRun),
  )
  // Ambang rank dikalibrasi dengan Neutrofil (sel dasar); sel lain diukur terpisah.
  .filter((r) => (r.character ?? 'neutrophil') === 'neutrophil');
const stages = validateStages(stagesRaw);

describe('kalibrasi rank terhadap bot playtest', () => {
  it('ada data bot untuk tiap stage', () => {
    for (const id of Object.keys(stages)) {
      expect(runs.filter((r) => r.stageId === id && r.win).length, id).toBeGreaterThanOrEqual(3);
    }
  });

  for (const [id, stage] of Object.entries(stages)) {
    const scores = runs.filter((r) => r.stageId === id && r.win).map((r) => r.score);
    const avg = scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length);

    it(`${id}: S dapat dicapai bot (semua run bot menang dengan S)`, () => {
      expect(Math.min(...scores)).toBeGreaterThanOrEqual(stage.ranks.S);
    });

    it(`${id}: S tidak remeh (>= 75% rata-rata bot) dan tidak melebihi rata-rata`, () => {
      expect(stage.ranks.S).toBeGreaterThanOrEqual(avg * 0.75);
      expect(stage.ranks.S).toBeLessThanOrEqual(avg);
    });

    it(`${id}: A dan B berjarak wajar dari S (A 60-80%, B 30-45% dari S)`, () => {
      expect(stage.ranks.A / stage.ranks.S).toBeGreaterThan(0.6);
      expect(stage.ranks.A / stage.ranks.S).toBeLessThan(0.8);
      expect(stage.ranks.B / stage.ranks.S).toBeGreaterThan(0.3);
      expect(stage.ranks.B / stage.ranks.S).toBeLessThan(0.45);
    });
  }
});
