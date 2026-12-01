/**
 * Renderer sprite sel/patogen prosedural (pixel art, top-down).
 * Bentuk didefinisikan sebagai fungsi "di dalam bentuk?" pada koordinat sub-piksel, lalu:
 * shading 4 nada (cahaya dari kiri-atas) → organel → mata → outline 1 px (warna tergelap palet).
 * Deterministik: hasil sama untuk parameter & seed yang sama.
 */
import { mulberry32 } from '../../src/core/rng.ts';
import { Raster } from '../lib/raster.ts';

export interface Ramp {
  outline: string;
  shadow: string;
  base: string;
  light: string;
  highlight: string;
}

export type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'capsule'; halfLength: number; radius: number }
  | {
      kind: 'spiky';
      radius: number;
      spikes: number;
      spikeLength: number;
      stalk: string;
      tip: string;
    };

export interface Organelle {
  /** Posisi relatif terhadap pusat, dalam satuan radius bentuk (-1..1). */
  u: number;
  v: number;
  r: number;
  color: string;
}

export interface Eye {
  u: number;
  v: number;
  /** 'dot' = 1 px pupil; 'big' = 2x2 putih + pupil. */
  style: 'dot' | 'big';
  angry?: boolean;
}

export interface CellDef {
  size: number;
  shape: Shape;
  ramp: Ramp;
  organelles: Organelle[];
  eyes: Eye[];
  eyeWhite: string;
  pupil: string;
}

export interface FrameParams {
  /** Skala sumbu X/Y (squash & stretch). */
  sx: number;
  sy: number;
  /** Rotasi duri (radian), untuk virus. */
  spin?: number;
  /** Seluruh tubuh memakai nada terang (frame "hit"). */
  flash?: boolean;
  /** 0..1 porsi piksel tubuh yang dihapus (animasi mati). */
  dissolve?: number;
  /** Puing yang terlempar: 0 = tidak ada, >0 = jarak lempar dalam piksel. */
  debris?: number;
  /** Mata disembunyikan (mis. saat mati). */
  noEyes?: boolean;
}

/** Hash deterministik 0..1 per piksel (untuk dissolve). */
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function insideBody(shape: Shape, dx: number, dy: number): boolean {
  switch (shape.kind) {
    case 'circle':
    case 'spiky':
      return dx * dx + dy * dy <= shape.radius * shape.radius;
    case 'capsule': {
      const cx = Math.max(-shape.halfLength, Math.min(shape.halfLength, dx));
      return (dx - cx) ** 2 + dy * dy <= shape.radius * shape.radius;
    }
  }
}

/** Jarak ternormalisasi 0 (pusat) .. 1 (tepi) dan normal kasar untuk shading. */
function normalAt(shape: Shape, dx: number, dy: number): { d: number; nx: number; ny: number } {
  let px = dx;
  if (shape.kind === 'capsule')
    px = dx - Math.max(-shape.halfLength, Math.min(shape.halfLength, dx));
  const r = shape.radius;
  const len = Math.hypot(px, dy);
  return { d: Math.min(1, len / r), nx: px / r, ny: dy / r };
}

export function renderCell(def: CellDef, p: FrameParams, seed = 1): Raster {
  const S = def.size;
  const out = new Raster(S, S);
  const c = S / 2;
  const body = new Uint8Array(S * S);

  // 1. Tubuh + shading
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - c) / p.sx;
      const dy = (y + 0.5 - c) / p.sy;
      if (!insideBody(def.shape, dx, dy)) continue;
      if (p.dissolve && hash2(x, y, seed) < p.dissolve) continue;
      body[y * S + x] = 1;
      const { d, nx, ny } = normalAt(def.shape, dx, dy);
      const light = -(nx * 0.65 + ny * 0.75);
      let col: string;
      if (p.flash) col = d > 0.75 ? def.ramp.light : def.ramp.highlight;
      else if (light > 0.45 && d > 0.25 && d < 0.75) col = def.ramp.highlight;
      else if (light > 0.1) col = def.ramp.light;
      else if (light < -0.5 || d > 0.92) col = def.ramp.shadow;
      else col = def.ramp.base;
      out.set(x, y, col);
    }
  }

  // 2. Organel (ikut skala bentuk)
  if (!p.flash) {
    const R = def.shape.radius;
    const halfL = def.shape.kind === 'capsule' ? def.shape.halfLength : 0;
    for (const o of def.organelles) {
      const ox = c + o.u * (R + halfL) * p.sx;
      const oy = c + o.v * R * p.sy;
      for (let y = Math.floor(oy - o.r); y <= Math.ceil(oy + o.r); y++) {
        for (let x = Math.floor(ox - o.r); x <= Math.ceil(ox + o.r); x++) {
          if (!body[y * S + x] || !out.inBounds(x, y)) continue;
          if ((x + 0.5 - ox) ** 2 + (y + 0.5 - oy) ** 2 <= o.r * o.r) out.set(x, y, o.color);
        }
      }
    }
  }

  // 3. Duri virus (digambar di luar tubuh, tidak di-shade)
  if (def.shape.kind === 'spiky') {
    const sh = def.shape;
    for (let i = 0; i < sh.spikes; i++) {
      const a = (i / sh.spikes) * Math.PI * 2 + (p.spin ?? 0);
      const cos = Math.cos(a) * p.sx;
      const sin = Math.sin(a) * p.sy;
      for (let t = sh.radius - 1; t <= sh.radius + sh.spikeLength; t += 0.5) {
        const x = Math.floor(c + cos * t);
        const y = Math.floor(c + sin * t);
        if (p.dissolve && hash2(x, y, seed + 7) < p.dissolve) continue;
        const isTip = t > sh.radius + sh.spikeLength - 1.2;
        if (!body[y * S + x] || isTip)
          out.set(x, y, isTip ? (p.flash ? def.ramp.highlight : sh.tip) : sh.stalk);
      }
    }
  }

  // 4. Mata
  if (!p.noEyes && !p.dissolve) {
    const R = def.shape.radius;
    const halfL = def.shape.kind === 'capsule' ? def.shape.halfLength : 0;
    for (const e of def.eyes) {
      const ex = Math.floor(c + e.u * (R + halfL) * p.sx);
      const ey = Math.floor(c + e.v * R * p.sy);
      if (e.style === 'big') {
        out.set(ex, ey, def.eyeWhite);
        out.set(ex + 1, ey, def.eyeWhite);
        out.set(ex, ey + 1, def.eyeWhite);
        out.set(ex + 1, ey + 1, def.pupil);
        if (e.angry) {
          out.set(ex, ey - 1, def.pupil);
          out.set(ex + 1, ey - 1, def.ramp.shadow);
        }
      } else {
        out.set(ex, ey, def.pupil);
      }
    }
  }

  // 5. Puing (animasi mati): piksel terlempar radial
  if (p.debris) {
    const rng = mulberry32(seed * 31 + 5);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const dist = p.debris * (0.6 + rng() * 0.6);
      const x = Math.floor(c + Math.cos(a) * dist);
      const y = Math.floor(c + Math.sin(a) * dist);
      // Sisakan 1 px untuk outline + 1 px margin (QC Q7).
      if (x >= 2 && y >= 2 && x < S - 2 && y < S - 2)
        out.set(x, y, i % 3 === 0 ? def.ramp.light : def.ramp.base);
    }
  }

  // 6. Outline 1 px di sekitar semua piksel opak
  const filled = new Uint8Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) filled[y * S + x] = out.opaque(x, y) ? 1 : 0;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (filled[y * S + x]) continue;
      const n =
        (x > 0 && filled[y * S + x - 1]) ||
        (x < S - 1 && filled[y * S + x + 1]) ||
        (y > 0 && filled[(y - 1) * S + x]) ||
        (y < S - 1 && filled[(y + 1) * S + x]);
      if (n) out.set(x, y, def.ramp.outline);
    }
  }
  return out;
}
