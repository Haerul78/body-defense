/**
 * Arus darah (GDD §3.8): siklus tenang -> peringatan -> deras. Saat deras, entitas terdorong
 * searah aliran. Logika murni: hasil hanya bergantung pada waktu stage yang berjalan.
 */
import type { CurrentDef } from './data/schema';

export type CurrentPhase = 'calm' | 'warning' | 'surge';

export interface CurrentState {
  phase: CurrentPhase;
  /** Kecepatan dorong dasar (px/detik) pada sumbu X; 0 di luar 'surge'. */
  vx: number;
  /** 0..1, naik & turun bertahap di awal dan akhir arus deras. */
  intensity: number;
}

export function currentAt(def: CurrentDef, elapsedMs: number): CurrentState {
  const cycle = def.calmMs + def.warningMs + def.surgeMs;
  const t = ((elapsedMs % cycle) + cycle) % cycle;
  if (t < def.calmMs) return { phase: 'calm', vx: 0, intensity: 0 };
  if (t < def.calmMs + def.warningMs) return { phase: 'warning', vx: 0, intensity: 0 };
  const s = t - def.calmMs - def.warningMs;
  const intensity = Math.max(0, Math.min(1, s / def.rampMs, (def.surgeMs - s) / def.rampMs));
  return { phase: 'surge', vx: def.direction * def.strength * intensity, intensity };
}
