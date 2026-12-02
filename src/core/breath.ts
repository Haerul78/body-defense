/**
 * Napas paru-paru (GDD §3.8): tenang -> peringatan -> tarik napas (menarik ke tengah) -> embus
 * (mendorong keluar). Logika murni: hasil hanya bergantung pada waktu stage yang berjalan.
 */
import type { BreathDef } from './data/schema';

export type BreathPhase = 'calm' | 'warning' | 'inhale' | 'exhale';

export interface BreathState {
  phase: BreathPhase;
  /**
   * Dorong radial bertanda dalam px/detik: positif = menuju tengah (tarik napas),
   * negatif = menjauhi tengah (embus). 0 di luar kedua fase itu.
   */
  radial: number;
  /** 0..1, naik dan turun bertahap di awal dan akhir tiap fase. */
  intensity: number;
}

export function breathAt(def: BreathDef, elapsedMs: number): BreathState {
  const cycle = def.calmMs + def.warningMs + def.inhaleMs + def.exhaleMs;
  const t = ((elapsedMs % cycle) + cycle) % cycle;
  if (t < def.calmMs) return { phase: 'calm', radial: 0, intensity: 0 };
  if (t < def.calmMs + def.warningMs) return { phase: 'warning', radial: 0, intensity: 0 };
  const s = t - def.calmMs - def.warningMs;
  const inhale = s < def.inhaleMs;
  const length = inhale ? def.inhaleMs : def.exhaleMs;
  const local = inhale ? s : s - def.inhaleMs;
  const intensity = Math.max(0, Math.min(1, local / def.rampMs, (length - local) / def.rampMs));
  return {
    phase: inhale ? 'inhale' : 'exhale',
    radial: (inhale ? 1 : -1) * def.strength * intensity,
    intensity,
  };
}

/** Vektor dorong (px/detik) di titik (x, y) untuk dorong radial `radial` terhadap pusat arena. */
export function radialPush(
  x: number,
  y: number,
  cx: number,
  cy: number,
  radial: number,
): { x: number; y: number } {
  const dx = cx - x;
  const dy = cy - y;
  const d = Math.hypot(dx, dy);
  // Tepat di pusat tidak ada arah: tidak ada dorong.
  if (d < 1) return { x: 0, y: 0 };
  return { x: (dx / d) * radial, y: (dy / d) * radial };
}
