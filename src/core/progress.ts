/** Aturan buka stage (GDD §3.11: berurutan) — logika murni. */
import type { StageProgress } from './save/SaveData';

type Progress = Readonly<Record<string, StageProgress | undefined>>;

/**
 * Stage pertama selalu terbuka; berikutnya terbuka setelah menang di stage sebelumnya.
 * Stage yang sudah pernah dimenangkan tetap bisa dimainkan lagi.
 */
export function isStageOpen(order: readonly string[], progress: Progress, id: string): boolean {
  const i = order.indexOf(id);
  if (i < 0) return false;
  if (i === 0 || progress[id]?.cleared === true) return true;
  return progress[order[i - 1]!]?.cleared === true;
}

export function nextStage(order: readonly string[], id: string): string | null {
  const i = order.indexOf(id);
  return i >= 0 ? (order[i + 1] ?? null) : null;
}
