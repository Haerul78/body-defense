// Generator sprite boss "Koloni Sepsis" (96x96): gerombolan kokus dengan wajah marah.
// Pemakaian: node tools/sprites/generate-boss.ts
// Output: art-source/sprites/boss_sepsis/{export,preview}/
import { mulberry32 } from '../../src/core/rng.ts';
import { Raster } from '../lib/raster.ts';
import { renderCell, type CellDef, type FrameParams, type Ramp } from './cells.ts';
import { drawGrid, exportSprite, type ExportFrame } from './export.ts';

const ID = 'boss_sepsis';
const S = 96;
const C = S / 2;
const OUT = '2e222f';

const OUTER: Ramp = {
  outline: OUT,
  shadow: '4c3e24',
  base: '676633',
  light: 'a2a947',
  highlight: 'd5e04b',
};
const CORE: Ramp = {
  outline: OUT,
  shadow: '676633',
  base: 'a2a947',
  light: 'd5e04b',
  highlight: 'fbff86',
};

interface Ball {
  /** Sudut (derajat, 0 = kanan, 90 = bawah) dan jarak dari pusat koloni. */
  angle: number;
  dist: number;
  radius: number;
  /** Digambar di depan inti. */
  front: boolean;
}

const SATELLITES: Ball[] = [
  { angle: 270, dist: 25, radius: 10, front: false },
  { angle: 318, dist: 26, radius: 9, front: false },
  { angle: 222, dist: 26, radius: 9, front: false },
  { angle: 2, dist: 27, radius: 10, front: false },
  { angle: 178, dist: 27, radius: 10, front: false },
  { angle: 38, dist: 27, radius: 9, front: true },
  { angle: 142, dist: 27, radius: 9, front: true },
  { angle: 90, dist: 27, radius: 8, front: true },
];
const CORE_RADIUS = 24;

interface Pose {
  /** Fase napas 0..1. */
  t: number;
  /** Amplitudo gerak satelit (px). */
  wobble: number;
  /** Skala seluruh koloni. */
  scale: number;
  /** Satelit terdorong keluar (px). */
  spread?: number;
  flash?: boolean;
  dissolve?: number;
  debris?: number;
  mouth?: 'grin' | 'open';
  noFace?: boolean;
  /** Geser horizontal seluruh koloni (guncangan). */
  shake?: number;
}

function ball(radius: number, ramp: Ramp, p: FrameParams, seed: number): Raster {
  const size = Math.ceil(radius * 2.5) + 6;
  const even = size % 2 === 0 ? size : size + 1;
  const def: CellDef = {
    size: even,
    shape: { kind: 'circle', radius },
    ramp,
    organelles: [],
    eyes: [],
    eyeWhite: 'ffffff',
    pupil: OUT,
  };
  return renderCell(def, p, seed);
}

function place(out: Raster, sprite: Raster, x: number, y: number): void {
  out.blit(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
}

const EYE = [
  'oooo......',
  'ooooooo...',
  '.oWWWWoooo',
  '.oWWWWWWWo',
  '.oWWRRWWo.',
  '..oWRRWo..',
  '...oooo...',
];
const GRIN = [
  'o.................o',
  'oo...............oo',
  '.oooooooooooooooo.',
  '..oWoWoWoWoWoWoo..',
  '...oooooooooooo...',
];
const OPEN = [
  '...ooooooooooooo...',
  '.ooWoWoWoWoWoWoWoo.',
  'oorrrrrrrrrrrrrrroo',
  'oorrrrrrrrrrrrrrroo',
  '.ooWoWoWoWoWoWoWoo.',
  '...ooooooooooooo...',
];

function face(out: Raster, cx: number, cy: number, mouth: 'grin' | 'open'): void {
  const colors = { o: OUT, W: 'ffffff', R: 'e83b3b', r: 'ae2334' };
  const left = EYE;
  const right = EYE.map((row) => [...row].reverse().join(''));
  drawGrid(out, left, colors, cx - 13, cy - 11);
  drawGrid(out, right, colors, cx + 3, cy - 11);
  const m = mouth === 'open' ? OPEN : GRIN;
  drawGrid(out, m, colors, cx - 9, cy + 3);
}

function render(pose: Pose, seed: number): Raster {
  const out = new Raster(S, S);
  const cx = C + (pose.shake ?? 0);
  const k = pose.scale;
  const params = (sx: number, sy: number): FrameParams => ({
    sx,
    sy,
    ...(pose.flash ? { flash: true } : {}),
    ...(pose.dissolve ? { dissolve: pose.dissolve } : {}),
  });
  const satellite = (b: Ball, i: number): void => {
    // Gelombang berpasangan kiri-kanan menjaga pusat massa tetap di tengah.
    const wave = Math.sin(pose.t * Math.PI * 2 + (i % 3) * 2.1);
    const dist = (b.dist + wave * pose.wobble + (pose.spread ?? 0)) * k;
    const a = (b.angle * Math.PI) / 180;
    const squash = 1 + wave * 0.03;
    place(
      out,
      ball(Math.max(1.2, b.radius * k), OUTER, params(squash, 2 - squash), seed + i),
      cx + Math.cos(a) * dist,
      C + Math.sin(a) * dist,
    );
  };
  SATELLITES.forEach((b, i) => !b.front && satellite(b, i));
  const breathe = Math.sin(pose.t * Math.PI * 2) * 0.02;
  place(
    out,
    ball(Math.max(1.5, CORE_RADIUS * k), CORE, params(1 + breathe, 1 - breathe), seed + 40),
    cx,
    C,
  );
  SATELLITES.forEach((b, i) => b.front && satellite(b, i));

  // Bintil merah (tanda infeksi) pada inti.
  if (!pose.dissolve && !pose.flash && k > 0.8) {
    for (const [dx, dy] of [
      [-14, -12],
      [13, -15],
      [16, 4],
      [-17, 5],
      [1, -18],
    ] as const) {
      const x = Math.round(cx + dx);
      const y = Math.round(C + dy);
      for (const [ox, oy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const)
        out.set(x + ox, y + oy, 'ae2334');
      out.set(x, y, 'ea4f36');
    }
  }
  if (!pose.noFace && !pose.dissolve && k > 0.75) {
    face(out, Math.round(cx), C, pose.mouth ?? 'grin');
  }

  if (pose.debris) {
    const rng = mulberry32(seed * 13 + 3);
    for (let i = 0; i < 60; i++) {
      const a = rng() * Math.PI * 2;
      const d = pose.debris * (0.45 + rng() * 0.55);
      const x = Math.floor(C + Math.cos(a) * d);
      const y = Math.floor(C + Math.sin(a) * d);
      if (x < 2 || y < 2 || x > S - 4 || y > S - 4) continue;
      const col = i % 4 === 0 ? 'ae2334' : i % 2 === 0 ? 'd5e04b' : 'a2a947';
      for (const [ox, oy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const)
        out.set(x + ox, y + oy, col);
    }
  }
  return out;
}

const seq = (n: number, ms: number, pose: (i: number) => Pose) =>
  Array.from({ length: n }, (_, i) => ({ pose: pose(i), ms }));

const ANIMS: Record<string, { pose: Pose; ms: number }[]> = {
  spawn: seq(6, 100, (i) => ({ t: 0, wobble: 0, scale: [0.2, 0.4, 0.6, 0.78, 1.05, 1][i]! })),
  idle: seq(6, 140, (i) => ({ t: i / 6, wobble: 1.2, scale: 1 })),
  move: seq(6, 110, (i) => ({ t: i / 6, wobble: 2, scale: 1 })),
  telegraph: seq(4, 120, (i) => ({
    t: i / 4,
    wobble: 0.5,
    scale: [1, 1.02, 1.04, 1.02][i]!,
    mouth: 'open',
  })),
  attack: seq(3, 100, (i) => ({
    t: 0,
    wobble: 0,
    scale: 1,
    spread: [3, 2, 0.5][i]!,
    mouth: 'open',
  })),
  transition: seq(8, 175, (i) => ({
    t: i / 8,
    wobble: 2,
    scale: [1, 0.94, 1.02, 0.92, 1.03, 0.94, 1.02, 1][i]!,
    shake: [2, -2, 2, -2, 1, -1, 1, 0][i]!,
    flash: i % 2 === 1,
    mouth: 'open',
  })),
  death: seq(12, 90, (i) =>
    i < 3
      ? {
          t: i / 3,
          wobble: 2.5,
          scale: 1,
          flash: i % 2 === 0,
          mouth: 'open',
          shake: i % 2 ? -2 : 2,
        }
      : {
          t: 0,
          wobble: 0,
          scale: 1,
          spread: Math.min(6, (i - 2) * 1.2),
          dissolve: Math.min(1, (i - 2) / 9),
          debris: 20 + (i - 2) * 3.4,
          noFace: true,
        },
  ),
};

const frames: ExportFrame[] = [];
for (const [tag, list] of Object.entries(ANIMS)) {
  list.forEach((f, i) => frames.push({ tag, raster: render(f.pose, 900 + i), ms: f.ms }));
}
exportSprite(ID, S, frames, 'body-defense/tools/sprites/generate-boss.ts', 3, true);
