// Generator sprite boss "Influenza Prime" (96x96): virus flu raksasa berduri dengan wajah marah.
// Pemakaian: node tools/sprites/generate-boss-prime.ts
// Output: art-source/sprites/boss_influenza_prime/{export,preview}/
// Memakai renderer sel yang sama dengan musuh (cells.ts), dibesarkan; animasi mengikuti boss Sepsis.
import { renderCell, type CellDef, type FrameParams } from './cells.ts';
import { exportSprite, type ExportFrame } from './export.ts';

const ID = 'boss_influenza_prime';
const S = 96;
const OUT = '2e222f';

const DEF: CellDef = {
  size: S,
  shape: {
    kind: 'spiky',
    radius: 28,
    spikes: 14,
    spikeLength: 10,
    stalk: 'a24b6f',
    tip: 'eaaded',
  },
  ramp: {
    outline: OUT,
    shadow: '6b3e75',
    base: '905ea9',
    light: 'a884f3',
    highlight: 'eaaded',
  },
  // Inti dan bintil gelap: virus yang "matang".
  organelles: [
    { u: -0.35, v: 0.3, r: 3.2, color: '484a77' },
    { u: 0.4, v: 0.35, r: 2.6, color: '484a77' },
    { u: 0.05, v: 0.62, r: 2.2, color: '484a77' },
    { u: -0.55, v: -0.05, r: 1.8, color: '6b3e75' },
    { u: 0.6, v: 0.0, r: 1.6, color: '6b3e75' },
  ],
  eyes: [
    { u: -0.42, v: -0.35, style: 'big', angry: true },
    { u: 0.12, v: -0.35, style: 'big', angry: true },
  ],
  eyeWhite: 'ffffff',
  pupil: OUT,
};

const p = (sx: number, sy: number, extra: Partial<FrameParams> = {}): FrameParams => ({
  sx,
  sy,
  ...extra,
});
const seq = (n: number, ms: number, f: (i: number) => FrameParams) =>
  Array.from({ length: n }, (_, i) => ({ p: f(i), ms }));

/**
 * Tag sama dengan boss Sepsis (spawn, idle, move, telegraph, attack, transition, death).
 * Kilat putih dibatasi: tidak ada tag yang berulang dengan kilat (batas 3 kedip/detik, A.4).
 */
const ANIMS: Record<string, { p: FrameParams; ms: number }[]> = {
  spawn: seq(6, 100, (i) =>
    p([0.2, 0.4, 0.6, 0.78, 1.08, 1][i]!, [0.2, 0.4, 0.6, 0.78, 1.08, 1][i]!),
  ),
  idle: seq(6, 140, (i) =>
    p(1 + 0.025 * Math.sin((i / 6) * Math.PI * 2), 1 - 0.02 * Math.sin((i / 6) * Math.PI * 2), {
      spin: (i / 6) * ((Math.PI * 2) / 14), // tepat satu jarak duri: loop mulus
    }),
  ),
  move: seq(6, 110, (i) =>
    p(1 + 0.05 * Math.sin((i / 6) * Math.PI * 2), 1 - 0.05 * Math.sin((i / 6) * Math.PI * 2), {
      spin: (i / 6) * (Math.PI / 7),
    }),
  ),
  telegraph: seq(4, 120, (i) =>
    p([1, 1.03, 1.06, 1.03][i]!, [1, 1.03, 1.06, 1.03][i]!, { spin: i * 0.05 }),
  ),
  attack: seq(3, 100, (i) => p([1.1, 1.05, 1][i]!, [0.92, 0.96, 1][i]!)),
  transition: seq(8, 175, (i) =>
    p(
      [1, 0.94, 1.02, 0.92, 1.03, 0.94, 1.02, 1][i]!,
      [1, 0.94, 1.02, 0.92, 1.03, 0.94, 1.02, 1][i]!,
      {
        // Satu kilat di awal saja.
        flash: i === 0,
        spin: i * 0.06,
      },
    ),
  ),
  death: seq(12, 90, (i) =>
    i < 3
      ? p(1 + i * 0.02, 1 + i * 0.02, { flash: i === 0 })
      : p(1.1, 1.1, {
          dissolve: Math.min(1, (i - 2) / 9),
          debris: 20 + (i - 2) * 3.4,
          noEyes: true,
        }),
  ),
};

const frames: ExportFrame[] = [];
let n = 0;
for (const [tag, list] of Object.entries(ANIMS)) {
  list.forEach((f, i) => frames.push({ tag, raster: renderCell(DEF, f.p, 900 + n + i), ms: f.ms }));
  n += list.length;
}
exportSprite(ID, S, frames, 'body-defense/tools/sprites/generate-boss-prime.ts', 3, true);
