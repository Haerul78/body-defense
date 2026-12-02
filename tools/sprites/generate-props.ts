// Generator sprite pemain, mata 8 arah, peluru, item, dan cincin telegraf (Phase C, gratis).
// Pemakaian: node tools/sprites/generate-props.ts [id ...]   (default: semua)
// Output: art-source/sprites/<id>/{export,preview}/ (format sama dengan generate.ts).
import { mulberry32 } from '../../src/core/rng.ts';
import { Raster } from '../lib/raster.ts';
import { renderCell, type CellDef, type FrameParams } from './cells.ts';
import { drawGrid, exportSprite, type ExportFrame } from './export.ts';

const APP = 'body-defense/tools/sprites/generate-props.ts';
const OUT = '2e222f';

/** Animasi pemain yang sama untuk semua sel imun (squash & stretch, kilat, bubar saat mati). */
function exportPlayerCell(id: string, def: CellDef, seed: number): void {
  const s = (sx: number, sy: number, extra: Partial<FrameParams> = {}): FrameParams => ({
    sx,
    sy,
    ...extra,
  });
  const anims: Record<string, { p: FrameParams; ms: number }[]> = {
    idle: [
      { p: s(1, 1), ms: 160 },
      { p: s(1.02, 0.99), ms: 140 },
      { p: s(1.04, 0.97), ms: 160 },
      { p: s(1.02, 0.99), ms: 140 },
    ],
    move: [
      { p: s(1.07, 0.94), ms: 100 },
      { p: s(1, 1), ms: 100 },
      { p: s(0.94, 1.07), ms: 100 },
      { p: s(1, 1), ms: 100 },
    ],
    dash: [
      { p: s(1.12, 0.9, { flash: true }), ms: 50 },
      { p: s(1.1, 0.92), ms: 50 },
      { p: s(1.04, 0.97), ms: 50 },
    ],
    attack: [
      { p: s(0.93, 1.06), ms: 40 },
      { p: s(1.04, 0.97), ms: 40 },
      { p: s(1, 1), ms: 40 },
    ],
    hit: [
      { p: s(1.06, 1.06, { flash: true }), ms: 70 },
      { p: s(1.08, 0.92), ms: 70 },
    ],
    death: [
      { p: s(1.08, 1.08, { flash: true }), ms: 80 },
      { p: s(1.1, 1.1, { dissolve: 0.2, debris: 4 }), ms: 90 },
      { p: s(1.1, 1.1, { dissolve: 0.45, debris: 7 }), ms: 90 },
      { p: s(1.1, 1.1, { dissolve: 0.7, debris: 9 }), ms: 90 },
      { p: s(1.1, 1.1, { dissolve: 0.9, debris: 11 }), ms: 90 },
      { p: s(1.1, 1.1, { dissolve: 1, debris: 12 }), ms: 120 },
    ],
    spawn: [
      { p: s(0.3, 0.3), ms: 80 },
      { p: s(0.6, 0.6), ms: 80 },
      { p: s(0.9, 0.9), ms: 80 },
      { p: s(1.06, 1.06), ms: 90 },
    ],
  };
  const frames: ExportFrame[] = [];
  for (const [tag, list] of Object.entries(anims)) {
    list.forEach((f, i) => frames.push({ tag, raster: renderCell(def, f.p, seed + i), ms: f.ms }));
  }
  exportSprite(id, 32, frames, APP);
}

// ---------- Pemain: Makrofag (sel besar berwarna persik dengan inti bersungut dan vakuola) ----------

function macrophage(): void {
  const def: CellDef = {
    size: 32,
    shape: { kind: 'circle', radius: 11.5 },
    ramp: { outline: OUT, shadow: 'f68181', base: 'fca790', light: 'fdcbb0', highlight: 'ffffff' },
    // Inti besar berlekuk (ginjal) + vakuola fagosit terang: ciri makrofag yang "menelan" patogen.
    organelles: [
      { u: -0.3, v: 0.05, r: 2.7, color: 'a24b6f' },
      { u: 0.18, v: -0.05, r: 2.5, color: 'a24b6f' },
      { u: 0, v: 0.3, r: 1.9, color: 'a24b6f' },
      { u: -0.05, v: 0.08, r: 1.2, color: '753c54' },
      { u: 0.5, v: 0.45, r: 1.2, color: 'fbff86' },
      { u: -0.55, v: -0.5, r: 1.1, color: 'fbff86' },
      { u: 0.55, v: -0.4, r: 1, color: 'cf657f' },
      { u: -0.45, v: 0.55, r: 1, color: 'cf657f' },
    ],
    eyes: [],
    eyeWhite: 'ffffff',
    pupil: OUT,
  };
  exportPlayerCell('char_macrophage', def, 601);
}

// ---------- Pemain: Neutrofil (sel darah putih dengan inti bersegmen) ----------

function neutrophil(): void {
  const rng = mulberry32(501);
  const granules = Array.from({ length: 6 }, () => {
    const a = rng() * Math.PI * 2;
    const d = 0.45 + rng() * 0.35;
    return { u: Math.cos(a) * d, v: Math.sin(a) * d, r: 0.55, color: '30e1b9' };
  });
  const def: CellDef = {
    size: 32,
    shape: { kind: 'circle', radius: 9.5 },
    ramp: { outline: OUT, shadow: '9babb2', base: 'c7dcd0', light: 'c7dcd0', highlight: 'ffffff' },
    // Inti neutrofil bersegmen 3 lobus (ciri khas yang edukatif) + granula teal.
    organelles: [
      { u: -0.36, v: 0.12, r: 1.7, color: '905ea9' },
      { u: 0, v: -0.08, r: 1.8, color: '905ea9' },
      { u: 0.36, v: 0.12, r: 1.7, color: '905ea9' },
      { u: -0.18, v: 0.02, r: 0.9, color: '6b3e75' },
      { u: 0.18, v: 0.02, r: 0.9, color: '6b3e75' },
      ...granules,
    ],
    eyes: [],
    eyeWhite: 'ffffff',
    pupil: OUT,
  };
  exportPlayerCell('char_neutrophil', def, 501);
}

// ---------- Pemain: Sel T (sel biru-putih dengan inti besar dan reseptor kuning) ----------

function tcell(): void {
  // Reseptor (kuning) tersebar di tepi membran: ciri sel T yang mengenali sasarannya.
  const receptors = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return { u: Math.cos(a) * 0.82, v: Math.sin(a) * 0.82, r: 0.55, color: 'f9c22b' };
  });
  const def: CellDef = {
    size: 32,
    shape: { kind: 'circle', radius: 10 },
    ramp: { outline: OUT, shadow: '4d65b4', base: '4d9be6', light: '8fd3ff', highlight: 'ffffff' },
    organelles: [
      { u: 0, v: 0.05, r: 3.6, color: '484a77' },
      { u: -0.1, v: -0.05, r: 1.8, color: '323353' },
      ...receptors,
    ],
    eyes: [],
    eyeWhite: 'ffffff',
    pupil: OUT,
  };
  exportPlayerCell('char_tcell', def, 701);
}

// ---------- Mata pemain: 8 arah (E, SE, S, SW, W, NW, N, NE) ----------

const EYE = [
  '..oooo..',
  '.oWWWWo.',
  'oWWWWWWo',
  'oWWWWWWo',
  'oWWWWWWo',
  'oWWWWWWo',
  '.oWWWWo.',
  '..oooo..',
];
/** Urutan sesuai sudut layar (y ke bawah): indeks = round(atan2(y, x) / 45°) mod 8. */
export const EYE_DIRS: readonly [number, number][] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

function eye(): void {
  const frames: ExportFrame[] = EYE_DIRS.map(([dx, dy]) => {
    const r = new Raster(8, 8);
    drawGrid(r, EYE, { o: OUT, W: 'ffffff' });
    const px = 3 + dx;
    const py = 3 + dy;
    for (const [x, y] of [
      [px, py],
      [px + 1, py],
      [px, py + 1],
      [px + 1, py + 1],
    ] as const)
      r.set(x, y, '323353');
    return { tag: 'look', raster: r, ms: 100 };
  });
  exportSprite('char_neutrophil_eye', 8, frames, APP);
}

// ---------- Peluru ----------

function bullets(): void {
  // Isi sprite menutup lingkaran hitbox r=3 (QC Q12).
  const player0 = [
    '........',
    '..oooo..',
    '.oyyyyo.',
    '.oyWWyo.',
    '.oyWWyo.',
    '.oyyyyo.',
    '..oooo..',
    '........',
  ];
  const player1 = [
    '........',
    '..oooo..',
    '.oyyyyo.',
    '.oyWyyo.',
    '.oyyWyo.',
    '.oyyyyo.',
    '..oooo..',
    '........',
  ];
  const pc = { o: 'f9c22b', y: 'fbff86', W: 'ffffff' };
  exportSprite(
    'proj_player',
    8,
    [player0, player1].map((g) => {
      const r = new Raster(8, 8);
      drawGrid(r, g, pc);
      return { tag: 'fly', raster: r, ms: 80 };
    }),
    APP,
  );

  // Berduri: bentuknya tetap berbeda dari peluru pemain walau tanpa warna.
  const enemy = [
    '........',
    '.o.oo.o.',
    '.oorroo.',
    '.oryyro.',
    '.oryyro.',
    '.oorroo.',
    '.o.oo.o.',
    '........',
  ];
  exportSprite(
    'proj_enemy',
    8,
    [
      { o: '6e2727', r: 'e83b3b', y: 'fb6b1d' },
      { o: '6e2727', r: 'e83b3b', y: 'f9c22b' },
    ].map((c) => {
      const r = new Raster(8, 8);
      drawGrid(r, enemy, c);
      return { tag: 'fly', raster: r, ms: 90 };
    }),
    APP,
  );
}

// ---------- Item ----------

const SAYUR = [
  '......oo....',
  '....ooLLo...',
  '...oLLLGLo..',
  '..oLLGGGGo..',
  '.oLLGGGVGo..',
  '.oLGGGVGGo..',
  '.oGGGVGGo...',
  '.oGGVGGo....',
  '..oVGGo.....',
  '.oVooo......',
  '.oo.........',
];
const BARBEL = [
  '.oo......oo.',
  'oPPo....oPPo',
  'oPHo....oPHo',
  'oPHooooooPHo',
  'oPHBBBBBBPHo',
  'oPHooooooPHo',
  'oPHo....oPHo',
  'oPPo....oPPo',
  '.oo......oo.',
];

// Power-up sementara (GDD §3.10): buah jeruk (Vitamin C), antibodi berbentuk Y, nyala api (Demam).
const VITAMIN_C = [
  '......oGo...',
  '.....oGGGo..',
  '..oooGGoooo.',
  '.oYYOOOOOOo.',
  'oYYOOOOOOOOo',
  'oYOOOOOOOOOo',
  'oOOOOOOOOOOo',
  'oOOOOOOOOOOo',
  '.oOOOOOOOOo.',
  '..oOOOOOOo..',
  '...oooooo...',
];
const ANTIBODY = [
  'oo........oo',
  'oPo......oPo',
  'oPPo....oPPo',
  '.oPPo..oPPo.',
  '..oPPooPPo..',
  '...oPPPPo...',
  '....oPPo....',
  '....oPHo....',
  '....oPHo....',
  '....oPPo....',
  '....oooo....',
];
const FEVER = [
  '.....oo.....',
  '....oRRo....',
  '...oRRRRo...',
  '..oRRRYRRo..',
  '..oRRYYYRo..',
  '.oRRRYYYRRo.',
  '.oRRYYYYYRo.',
  '.oRRYYYYYRo.',
  '.oRRRYYYRRo.',
  '..oRRRRRRo..',
  '...oooooo...',
];

function pickup(
  id: string,
  grid: string[],
  colors: Record<string, string>,
  glint: [number, number],
): void {
  const bob = [0, -1, -1, 0];
  const top = Math.floor((14 - grid.length) / 2);
  const frames: ExportFrame[] = bob.map((b, i) => {
    const r = new Raster(14, 14);
    drawGrid(r, grid, colors, 1, top + b + 1);
    if (i === 1 || i === 2) r.set(1 + glint[0], top + b + 1 + glint[1], 'ffffff');
    return { tag: 'idle', raster: r, ms: 150 };
  });
  exportSprite(id, 14, frames, APP);
}

// ---------- Cincin telegraf spawn ----------

function telegraph(): void {
  const S = 24;
  const frames: ExportFrame[] = [10, 9, 8, 7].map((radius, fi) => {
    const r = new Raster(S, S);
    const c = S / 2;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
        if (Math.abs(d - radius) > 0.5) continue;
        const seg = Math.floor(
          ((Math.atan2(y + 0.5 - c, x + 0.5 - c) + Math.PI) / (Math.PI * 2)) * 12 + fi * 0.5,
        );
        if (seg % 2 === 0) r.set(x, y, fi % 2 === 0 ? 'e83b3b' : 'fb6b1d');
      }
    }
    for (const [x, y] of [
      [11, 11],
      [12, 11],
      [11, 12],
      [12, 12],
    ] as const)
      r.set(x, y, 'e83b3b');
    return { tag: 'pulse', raster: r, ms: 100 };
  });
  exportSprite('fx_telegraph', S, frames, APP);
}

const ALL: Record<string, () => void> = {
  char_neutrophil: neutrophil,
  char_macrophage: macrophage,
  char_tcell: tcell,
  char_neutrophil_eye: eye,
  proj: bullets,
  pickup_sayur: () =>
    pickup('pickup_sayur', SAYUR, { o: OUT, L: '91db69', G: '1ebc73', V: '165a4c' }, [7, 2]),
  pickup_barbel: () =>
    pickup('pickup_barbel', BARBEL, { o: OUT, P: '4d9be6', H: '8fd3ff', B: '9babb2' }, [2, 2]),
  pickup_vitamin_c: () =>
    pickup(
      'pickup_vitamin_c',
      VITAMIN_C,
      { o: OUT, O: 'fb6b1d', Y: 'f9c22b', G: '1ebc73' },
      [3, 3],
    ),
  pickup_antibody: () =>
    pickup('pickup_antibody', ANTIBODY, { o: OUT, P: 'a884f3', H: 'eaaded' }, [2, 1]),
  pickup_fever: () => pickup('pickup_fever', FEVER, { o: OUT, R: 'e83b3b', Y: 'f9c22b' }, [4, 3]),
  fx_telegraph: telegraph,
};

const wanted = process.argv.slice(2);
for (const [id, fn] of Object.entries(ALL)) if (wanted.length === 0 || wanted.includes(id)) fn();
