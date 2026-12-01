/**
 * Kedip transparansi (pemain kebal, item yang hampir hilang) — logika murni.
 * Batas fotosensitif addendum A.4: maksimal 3 kedip per detik.
 */

/** Lama satu keadaan; periode 360 ms = 2,8 kedip/detik. */
export const BLINK_PHASE_MS = 180;

const DIM_ALPHA = 0.35;
/** Redup tetap saat pengaturan "Kurangi kilatan" aktif. */
const CALM_ALPHA = 0.55;

export function blinkAlpha(nowMs: number, calm: boolean): number {
  if (calm) return CALM_ALPHA;
  return Math.floor(nowMs / BLINK_PHASE_MS) % 2 === 0 ? DIM_ALPHA : 1;
}
