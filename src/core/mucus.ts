/** Lendir paru-paru: genangan yang memperlambat siapa pun di dalamnya — logika murni. */
import type { MucusPatch } from './data/schema';

/** Apakah lingkaran bertitik pusat (x, y) berjari-jari `r` menyentuh genangan mana pun. */
export function inMucus(
  patches: readonly MucusPatch[] | undefined,
  x: number,
  y: number,
  r = 0,
): boolean {
  if (!patches) return false;
  return patches.some((p) => Math.hypot(p.x - x, p.y - y) <= p.r + r);
}

/** Pengali kecepatan di titik itu: `factor` di dalam genangan, 1 di luar. */
export const mucusFactor = (
  patches: readonly MucusPatch[] | undefined,
  x: number,
  y: number,
  factor: number,
): number => (inMucus(patches, x, y) ? factor : 1);
