/** Navigasi fokus menu — logika murni (tanpa Phaser). */

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Pos {
  x: number;
  y: number;
}

/** Selisih di bawah ini dianggap sejajar (bukan "di atas/bawah" atau "kiri/kanan"). */
const EPS = 1;
/** Menyimpang dari sumbu gerak lebih mahal daripada jarak lurus: tombol segaris menang. */
const OFF_AXIS_WEIGHT = 2;

export const firstAvailable = (items: readonly (Pos | null)[]): number =>
  items.findIndex((p) => p !== null);

/**
 * Tombol berikutnya menurut arah, berdasarkan posisinya di layar. `null` = tidak bisa difokuskan
 * (mis. tombol nonaktif). Atas/bawah berputar ke ujung lain bila sudah mentok; kiri/kanan berhenti.
 * Mengembalikan `current` bila tidak ada tujuan.
 */
export function nextFocus(items: readonly (Pos | null)[], current: number, dir: Dir): number {
  const from = items[current];
  if (!from) return Math.max(0, firstAvailable(items));
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'down' || dir === 'right' ? 1 : -1;
  // Jarak sepanjang sumbu gerak (positif = searah) dan simpangan pada sumbu lain.
  const along = (p: Pos): number => sign * (vertical ? p.y - from.y : p.x - from.x);
  const off = (p: Pos): number => Math.abs(vertical ? p.x - from.x : p.y - from.y);

  let best = -1;
  let bestScore = Infinity;
  items.forEach((p, i) => {
    if (!p || i === current || along(p) <= EPS) return;
    const score = along(p) + OFF_AXIS_WEIGHT * off(p);
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  if (best >= 0) return best;
  if (!vertical) return current;

  // Berputar: tidak ada yang searah, jadi semua tombol ada di sisi lawan. Ambil yang terjauh
  // di sisi itu (along paling negatif), dengan tetap mengutamakan yang segaris.
  let wrapped = -1;
  let wrapScore = Infinity;
  items.forEach((p, i) => {
    if (!p || i === current) return;
    const score = along(p) + OFF_AXIS_WEIGHT * off(p);
    if (score < wrapScore) {
      wrapScore = score;
      wrapped = i;
    }
  });
  return wrapped >= 0 ? wrapped : current;
}

/**
 * Pengulangan untuk arah yang ditahan (stik/D-pad): aksi pertama langsung, lalu setelah
 * `delayMs` berulang tiap `intervalMs`.
 */
export class HoldRepeat {
  private since = -1;
  private last = 0;

  constructor(
    private readonly delayMs = 350,
    private readonly intervalMs = 120,
  ) {}

  tick(held: boolean, nowMs: number): boolean {
    if (!held) {
      this.since = -1;
      return false;
    }
    if (this.since < 0) {
      this.since = nowMs;
      this.last = nowMs;
      return true;
    }
    if (nowMs - this.since < this.delayMs || nowMs - this.last < this.intervalMs) return false;
    this.last = nowMs;
    return true;
  }
}
