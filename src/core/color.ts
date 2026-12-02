/** Warna 0xRRGGBB — logika murni. */
const lerp = (a: number, b: number, t: number): number => Math.round(a + (b - a) * t);

/** Warna di antara dua warna: t=0 → `from`, t=1 → `to` (t dibatasi 0..1). */
export function mixColor(from: number, to: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  const r = lerp((from >> 16) & 0xff, (to >> 16) & 0xff, k);
  const g = lerp((from >> 8) & 0xff, (to >> 8) & 0xff, k);
  const b = lerp(from & 0xff, to & 0xff, k);
  return (r << 16) | (g << 8) | b;
}
