import { describe, expect, it } from 'vitest';
import codexRaw from '../../src/data/codex.json';
import { findEntry, pickFact, sourceLabel } from '../../src/core/codex';
import {
  BOSS_KINDS,
  DataError,
  ENEMY_KINDS,
  validateCodex,
  type CodexData,
} from '../../src/core/data/schema';
import { mulberry32 } from '../../src/core/rng';

const codex = validateCodex(codexRaw);

/** Hanya lembaga kesehatan/ilmiah resmi (GDD §3.12: WHO, Kemenkes RI, CDC, buku teks). */
const TRUSTED_HOSTS = [
  'who.int',
  'cdc.gov',
  'nih.gov',
  'medlineplus.gov',
  'genome.gov',
  'kemkes.go.id',
];

describe('data Ensiklopedia', () => {
  it('memuat satu entri untuk tiap musuh dan boss', () => {
    expect(codex.entries.map((e) => e.id).sort()).toEqual([...ENEMY_KINDS, ...BOSS_KINDS].sort());
  });

  it('setiap fakta bersumber dari lembaga tepercaya, lewat https, dengan tanggal halaman', () => {
    for (const entry of codex.entries) {
      for (const fact of entry.facts) {
        const url = new URL(fact.source.url);
        expect(url.protocol, fact.text).toBe('https:');
        expect(
          TRUSTED_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`)),
          fact.source.url,
        ).toBe(true);
        expect(fact.source.pageDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  const mutate = (
    fn: (raw: { entries: { facts: { text: string; source: { url: string } }[] }[] }) => void,
  ) => {
    const raw = structuredClone(codexRaw) as unknown as Parameters<typeof fn>[0];
    fn(raw);
    return () => validateCodex(raw);
  };

  it('menolak sumber non-https, teks terlalu panjang, entri kurang, dan fakta kurang dari 2', () => {
    expect(mutate((r) => (r.entries[0]!.facts[0]!.source.url = 'http://contoh.id'))).toThrow(
      /https/,
    );
    expect(mutate((r) => (r.entries[0]!.facts[0]!.text = 'x'.repeat(200)))).toThrow(/maksimal 190/);
    expect(mutate((r) => r.entries.pop())).toThrow(/belum ada/);
    expect(mutate((r) => (r.entries[0]!.facts.length = 1))).toThrow(/2-4 fakta/);
    expect(mutate((r) => r.entries.push(structuredClone(r.entries[0]!)))).toThrow(DataError);
  });
});

describe('pickFact', () => {
  const rng = () => mulberry32(3);

  it('entri yang baru terbuka didahulukan, dengan fakta pertamanya', () => {
    const pick = pickFact(
      codex,
      { newIds: ['influenza'], defeated: ['bacil', 'influenza'], unlocked: [] },
      rng(),
    );
    expect(pick?.entryId).toBe('influenza');
    expect(pick?.text).toBe(findEntry(codex, 'influenza')!.facts[0]!.text);
  });

  it('tanpa entri baru: dari jenis yang dikalahkan di run ini', () => {
    for (let seed = 0; seed < 20; seed++) {
      const pick = pickFact(
        codex,
        { newIds: [], defeated: ['coccus'], unlocked: ['bacil'] },
        mulberry32(seed),
      );
      expect(pick?.entryId).toBe('coccus');
    }
  });

  it('tidak ada yang dikalahkan: dari entri yang sudah terbuka; belum ada sama sekali: null', () => {
    expect(
      pickFact(codex, { newIds: [], defeated: [], unlocked: ['sepsis'] }, rng())?.entryId,
    ).toBe('sepsis');
    expect(pickFact(codex, { newIds: [], defeated: [], unlocked: [] }, rng())).toBeNull();
  });

  it('id tak dikenal diabaikan; hasil deterministik menurut seed', () => {
    const ctx = { newIds: [], defeated: ['naga', 'bacil'], unlocked: [] };
    expect(pickFact(codex, ctx, rng())?.entryId).toBe('bacil');
    expect(pickFact(codex, ctx, mulberry32(9))).toEqual(pickFact(codex, ctx, mulberry32(9)));
  });

  it('label sumber memuat lembaga dan tahun', () => {
    const data: CodexData = codex;
    const source = data.entries[0]!.facts[0]!.source;
    expect(sourceLabel(source)).toBe(`${source.name} (${source.pageDate.slice(0, 4)})`);
  });
});
