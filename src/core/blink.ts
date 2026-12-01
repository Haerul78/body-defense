/**
 * Aturan kedip (pemain kebal, item yang hampir hilang, kena tembak) — logika murni.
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

/** Jarak minimal antar kedip kena tembak: 2,8/detik walau peluru datang lebih cepat. */
export const HIT_FLASH_GAP_MS = 360;

/** Membatasi kedip kena tembak untuk satu sprite. */
export class HitFlashGate {
  private nextAt = 0;

  /** true bila boleh berkedip sekarang; sekaligus memulai jeda berikutnya. */
  tryStart(nowMs: number): boolean {
    if (nowMs < this.nextAt) return false;
    this.nextAt = nowMs + HIT_FLASH_GAP_MS;
    return true;
  }

  /** Untuk sprite ter-pool yang dipakai ulang. */
  reset(): void {
    this.nextAt = 0;
  }
}
