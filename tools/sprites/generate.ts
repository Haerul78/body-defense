// Generator sprite musuh prosedural (pilot Phase C, gratis).
// Pemakaian: node tools/sprites/generate.ts [id ...]   (default: semua)
// Output per asset di art-source/sprites/<id>/:
//   export/<id>.png + <id>.json   (strip horizontal + JSON format Aseprite, siap load.aseprite)
//   preview/<id>-sheet.png        (lembar kontak 6x: tiap tag satu baris, latar kotak & latar organ)
import { mulberry32 } from '../../src/core/rng.ts';
import { renderCell, type CellDef, type FrameParams, type Organelle } from './cells.ts';
import { exportSprite, type ExportFrame } from './export.ts';

interface AnimFrame {
  p: FrameParams;
  ms: number;
}
type Anims = Record<string, AnimFrame[]>;

/** Animasi standar (GDD/art direction §4.4): idle, move, hit, death, spawn. `amp` = amplitudo squash. */
function standardAnims(amp: number, spinStep = 0): Anims {
  const s = (sx: number, sy: number, spin = 0): FrameParams => ({ sx, sy, spin });
  return {
    idle: [
      { p: s(1, 1), ms: 160 },
      { p: s(1 + amp * 0.5, 1 - amp * 0.4), ms: 140 },
      { p: s(1 + amp, 1 - amp * 0.8), ms: 160 },
      { p: s(1 + amp * 0.5, 1 - amp * 0.4), ms: 140 },
    ],
    move: [
      { p: s(1 + amp * 1.2, 1 - amp, 0), ms: 110 },
      { p: s(1, 1, spinStep), ms: 110 },
      { p: s(1 - amp, 1 + amp * 1.2, spinStep * 2), ms: 110 },
      { p: s(1, 1, spinStep * 3), ms: 110 },
    ],
    hit: [
      { p: { ...s(1 + amp, 1 + amp), flash: true }, ms: 60 },
      { p: s(1 + amp * 1.5, 1 - amp * 1.5), ms: 60 },
    ],
    death: [
      { p: { ...s(1 + amp * 1.5, 1 + amp * 1.5), flash: true }, ms: 60 },
      { p: { ...s(1.1, 1.1), dissolve: 0.2, debris: 3, noEyes: true }, ms: 70 },
      { p: { ...s(1.12, 1.12), dissolve: 0.45, debris: 5, noEyes: true }, ms: 70 },
      { p: { ...s(1.12, 1.12), dissolve: 0.7, debris: 7, noEyes: true }, ms: 70 },
      { p: { ...s(1.12, 1.12), dissolve: 0.9, debris: 8.5, noEyes: true }, ms: 70 },
      { p: { ...s(1.12, 1.12), dissolve: 1, debris: 9.5, noEyes: true }, ms: 80 },
    ],
    spawn: [
      { p: s(0.3, 0.3), ms: 80 },
      { p: s(0.6, 0.6), ms: 80 },
      { p: s(0.9, 0.9), ms: 80 },
      { p: s(1 + amp * 1.5, 1 + amp * 1.5), ms: 90 },
    ],
  };
}

function seededOrganelles(
  seed: number,
  n: number,
  color: string,
  rMin: number,
  rMax: number,
  spread: number,
): Organelle[] {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * spread;
    return { u: Math.cos(a) * d, v: Math.sin(a) * d, r: rMin + rng() * (rMax - rMin), color };
  });
}

const OUT = '2e222f';

interface AssetDef {
  id: string;
  seed: number;
  def: CellDef;
  anims: Anims;
}

const ASSETS: AssetDef[] = [
  {
    id: 'enemy_bacil',
    seed: 11,
    def: {
      size: 24,
      shape: { kind: 'capsule', halfLength: 4, radius: 5 },
      ramp: {
        outline: OUT,
        shadow: '165a4c',
        base: '239063',
        light: '1ebc73',
        highlight: '91db69',
      },
      organelles: [
        ...seededOrganelles(11, 3, '165a4c', 0.8, 1.3, 0.55).map((o) => ({ ...o, u: o.u - 0.2 })),
        { u: -0.55, v: -0.25, r: 0.7, color: 'cddf6c' },
      ],
      eyes: [
        { u: 0.45, v: -0.35, style: 'big' },
        { u: 0.72, v: -0.35, style: 'big' },
      ],
      eyeWhite: 'ffffff',
      pupil: OUT,
    },
    anims: standardAnims(0.09),
  },
  {
    id: 'enemy_coccus',
    seed: 23,
    def: {
      size: 16,
      shape: { kind: 'circle', radius: 4.6 },
      ramp: {
        outline: OUT,
        shadow: 'a2a947',
        base: 'd5e04b',
        light: 'fbff86',
        highlight: 'ffffff',
      },
      organelles: [{ u: 0.35, v: 0.4, r: 0.7, color: 'a2a947' }],
      eyes: [
        { u: -0.3, v: -0.1, style: 'dot' },
        { u: 0.25, v: -0.1, style: 'dot' },
      ],
      eyeWhite: 'ffffff',
      pupil: OUT,
    },
    anims: standardAnims(0.07),
  },
  {
    id: 'enemy_influenza',
    seed: 37,
    def: {
      size: 26,
      shape: {
        kind: 'spiky',
        radius: 6.4,
        spikes: 9,
        spikeLength: 3,
        stalk: 'cf657f',
        tip: 'fca790',
      },
      ramp: {
        outline: OUT,
        shadow: '831c5d',
        base: 'c32454',
        light: 'f04f78',
        highlight: 'f68181',
      },
      organelles: seededOrganelles(37, 4, '45293f', 0.6, 0.9, 0.5).map((o) => ({
        ...o,
        v: o.v + 0.25,
      })),
      eyes: [
        { u: -0.45, v: -0.3, style: 'big', angry: true },
        { u: 0.15, v: -0.3, style: 'big', angry: true },
      ],
      eyeWhite: 'ffffff',
      pupil: OUT,
    },
    anims: standardAnims(0.05, Math.PI / 18),
  },
  {
    id: 'enemy_spore',
    seed: 53,
    def: {
      size: 24,
      shape: { kind: 'circle', radius: 7.4 },
      ramp: {
        outline: OUT,
        shadow: '6b3e75',
        base: '905ea9',
        light: 'a884f3',
        highlight: 'eaaded',
      },
      // Bintik pucat seperti tudung jamur.
      organelles: [
        { u: -0.4, v: -0.45, r: 0.9, color: 'eaaded' },
        { u: 0.45, v: -0.2, r: 0.8, color: 'eaaded' },
        { u: -0.05, v: 0.45, r: 0.9, color: 'eaaded' },
        { u: 0.5, v: 0.5, r: 0.6, color: '6b3e75' },
      ],
      eyes: [
        { u: -0.3, v: -0.05, style: 'big', angry: true },
        { u: 0.3, v: -0.05, style: 'big', angry: true },
      ],
      eyeWhite: 'ffffff',
      pupil: OUT,
    },
    anims: standardAnims(0.04),
  },
  {
    id: 'enemy_splitter',
    seed: 71,
    def: {
      size: 26,
      shape: {
        kind: 'spiky',
        radius: 7.2,
        spikes: 7,
        spikeLength: 2.6,
        stalk: 'cd683d',
        tip: 'f9c22b',
      },
      ramp: {
        outline: OUT,
        shadow: 'cd683d',
        base: 'fb6b1d',
        light: 'f79617',
        highlight: 'f9c22b',
      },
      // Dua inti berdampingan: petunjuk bahwa ia akan membelah.
      organelles: [
        { u: -0.45, v: 0.35, r: 1.1, color: '9e4539' },
        { u: 0.45, v: 0.35, r: 1.1, color: '9e4539' },
      ],
      eyes: [
        { u: -0.4, v: -0.35, style: 'dot' },
        { u: 0.2, v: -0.35, style: 'dot' },
      ],
      eyeWhite: 'ffffff',
      pupil: OUT,
    },
    anims: standardAnims(0.06, Math.PI / 20),
  },
];

function exportAsset(a: AssetDef): void {
  const frames: ExportFrame[] = [];
  for (const [tag, list] of Object.entries(a.anims)) {
    list.forEach((f, i) =>
      frames.push({ tag, raster: renderCell(a.def, f.p, a.seed + i), ms: f.ms }),
    );
  }
  exportSprite(a.id, a.def.size, frames, 'body-defense/tools/sprites/generate.ts');
}

const wanted = process.argv.slice(2);
for (const a of ASSETS) if (wanted.length === 0 || wanted.includes(a.id)) exportAsset(a);
