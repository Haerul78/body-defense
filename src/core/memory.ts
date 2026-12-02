/**
 * Memori Imun (GDD §3.11) — mata uang meta dari skor, dibelanjakan untuk peningkatan permanen kecil.
 * Logika murni (tanpa Phaser). Angkanya ada di `src/data/gameplay.json` (`meta`).
 */
import type { MetaData, MetaPerkDef, MetaPerkId } from './data/schema';

/** Tingkat tiap peningkatan yang dimiliki (id -> tingkat); yang belum dibeli tidak ada. */
export type PerkLevels = Readonly<Record<string, number>>;

/** Bonus permanen sebagai pecahan (0.06 = +6%). */
export type MetaBonus = Record<MetaPerkId, number>;

export const NO_META: Readonly<MetaBonus> = {
  fireRate: 0,
  moveSpeed: 0,
  dashCooldown: 0,
  magnet: 0,
  hitInvuln: 0,
};

/**
 * Memori Imun yang didapat dari satu run: 1 per `perScore` skor (kalah: dikali `lossFactor`),
 * ditambah bonus sekali saat stage pertama kali dimenangkan.
 */
export function memoryEarned(
  score: number,
  win: boolean,
  firstClear: boolean,
  earn: MetaData['earn'],
): number {
  const base = Math.floor((Math.max(0, score) * (win ? 1 : earn.lossFactor)) / earn.perScore);
  return base + (win && firstClear ? earn.firstClearBonus : 0);
}

/** Tingkat yang sah: bilangan bulat 0..maxLevel (save lama/rusak tidak boleh melewati batas). */
export function perkLevel(levels: PerkLevels, def: MetaPerkDef): number {
  const n = levels[def.id];
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  return Math.min(def.maxLevel, Math.max(0, Math.floor(n)));
}

/** Harga tingkat berikutnya, atau null bila sudah maksimal. Tingkat ke-n berharga `baseCost * n`. */
export function nextCost(def: MetaPerkDef, level: number): number | null {
  return level >= def.maxLevel ? null : def.baseCost * (level + 1);
}

/** Bonus permanen total dari semua peningkatan yang dimiliki. */
export function metaBonuses(defs: readonly MetaPerkDef[], levels: PerkLevels): MetaBonus {
  const out: MetaBonus = { ...NO_META };
  for (const d of defs) out[d.id] = perkLevel(levels, d) * d.amount;
  return out;
}

export type BuyResult =
  | { ok: true; levels: Record<string, number>; balance: number; cost: number; level: number }
  | { ok: false; reason: 'unknown' | 'maxed' | 'poor'; cost: number | null };

/** Membeli satu tingkat. Tidak mengubah masukan; hasilnya dipakai pemanggil untuk menyimpan. */
export function buyPerk(
  defs: readonly MetaPerkDef[],
  levels: PerkLevels,
  balance: number,
  id: string,
): BuyResult {
  const def = defs.find((d) => d.id === id);
  if (!def) return { ok: false, reason: 'unknown', cost: null };
  const level = perkLevel(levels, def);
  const cost = nextCost(def, level);
  if (cost === null) return { ok: false, reason: 'maxed', cost };
  if (balance < cost) return { ok: false, reason: 'poor', cost };
  return {
    ok: true,
    levels: { ...levels, [def.id]: level + 1 },
    balance: balance - cost,
    cost,
    level: level + 1,
  };
}

/** Total yang sudah dibelanjakan untuk satu peningkatan pada tingkat tertentu. */
export function spentOn(def: MetaPerkDef, level: number): number {
  return (def.baseCost * level * (level + 1)) / 2;
}

/** Mengembalikan semua Memori yang sudah dibelanjakan dan membuka semua peningkatan lagi. */
export function refundAll(
  defs: readonly MetaPerkDef[],
  levels: PerkLevels,
  balance: number,
): { levels: Record<string, number>; balance: number; refunded: number } {
  const refunded = defs.reduce((sum, d) => sum + spentOn(d, perkLevel(levels, d)), 0);
  return { levels: {}, balance: balance + refunded, refunded };
}

/** Ringkasan efek untuk UI, mis. "+6%" (tingkat 2 dari +3%). */
export function percentText(bonus: number): string {
  return `${Math.round(bonus * 100)}%`;
}
