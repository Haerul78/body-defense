/**
 * Ensiklopedia Patogen (GDD §3.11–3.12) — logika murni. Entri terbuka saat jenis musuh itu
 * pertama kali dikalahkan; setiap fakta kesehatan wajib punya sumber (divalidasi di skema).
 */
import type { CodexData, CodexEntry } from './data/schema';
import type { Rng } from './rng';

export interface FactPick {
  entryId: string;
  entryName: string;
  text: string;
  /** Mis. "CDC (2025)". */
  source: string;
}

export const sourceLabel = (s: { name: string; pageDate: string }): string =>
  `${s.name} (${s.pageDate.slice(0, 4)})`;

export function findEntry(data: CodexData, id: string): CodexEntry | undefined {
  return data.entries.find((e) => e.id === id);
}

/**
 * Satu fakta untuk layar hasil. Prioritas: entri yang baru terbuka (fakta pertamanya),
 * lalu jenis yang dikalahkan di run ini, lalu entri yang sudah terbuka sebelumnya.
 * Null bila belum ada entri terbuka sama sekali.
 */
export function pickFact(
  data: CodexData,
  ctx: { newIds: readonly string[]; defeated: readonly string[]; unlocked: readonly string[] },
  rng: Rng,
): FactPick | null {
  const known = (ids: readonly string[]) =>
    ids.map((id) => findEntry(data, id)).filter((e): e is CodexEntry => e !== undefined);
  const fresh = known(ctx.newIds);
  const pool = fresh.length > 0 ? fresh : known(ctx.defeated);
  const entries = pool.length > 0 ? pool : known(ctx.unlocked);
  if (entries.length === 0) return null;
  const entry = entries[Math.floor(rng() * entries.length)]!;
  const fact =
    fresh.length > 0 ? entry.facts[0]! : entry.facts[Math.floor(rng() * entry.facts.length)]!;
  return {
    entryId: entry.id,
    entryName: entry.name,
    text: fact.text,
    source: sourceLabel(fact.source),
  };
}
