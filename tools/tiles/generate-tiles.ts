// Generator tileset & peta Tiled World 1 (pembuluh darah) + sel darah merah dekoratif.
// Pemakaian: node tools/tiles/generate-tiles.ts
// Output:
//   art-source/tiles/tiles_world1_vessel/export/{tiles_world1_vessel.png, tiles_world1_vessel.tmj}
//   art-source/tiles/tiles_world1_vessel/preview/{tileset.png, seam-test.png}
//   art-source/sprites/deco_rbc/{export,preview}
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mulberry32 } from '../../src/core/rng.ts';
import { Raster } from '../lib/raster.ts';
import { exportSprite, root, type ExportFrame } from '../sprites/export.ts';

// TILE_THEME=lung membuat varian World 2 (paru-paru) dengan palet merah muda; bawaan: World 1.
const LUNG = process.env.TILE_THEME === 'lung';
const ID = LUNG ? 'tiles_world2_lung' : 'tiles_world1_vessel';

/** Tukar warna pembuluh darah -> jaringan paru-paru (semua warna tetap dari Resurrect 64). */
const LUNG_SWAP: Record<string, string> = {
  '3e3546': '484a77', // bintik lantai (lantai tetap gelap agar aktor terbaca, T8)
  '6e2727': 'a24b6f', // dinding gelap
  '7a3045': 'cf657f', // inti sel dinding
  ae2334: 'cf657f', // dinding tengah
  b33831: 'ed8099', // dinding terang
};

function recolor(src: Raster): Raster {
  if (!LUNG) return src;
  const out = new Raster(src.width, src.height);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const h = src.hex(x, y);
      if (h !== null) out.set(x, y, LUNG_SWAP[h] ?? h);
    }
  }
  return out;
}
const T = 16;
/** Peta 40x23 (640x368; 8 px terbawah berada di luar layar 360). */
const COLS = 40;
const ROWS = 23;

// Lantai gelap & redup agar aktor menonjol (art direction §4.1: latar lebih redup dari aktor).
export const FLOOR_BASE = '45293f';

/** Detail lantai tidak pernah menyentuh tepi tile, jadi kombinasi apa pun tersambung mulus. */
function floorTile(variant: number): Raster {
  const r = new Raster(T, T);
  r.fill(FLOOR_BASE);
  const dot = (x: number, y: number, c: string) => r.set(x, y, c);
  if (variant === 1) {
    for (const [x, y] of [
      [4, 5],
      [5, 5],
      [11, 10],
      [8, 13],
    ] as const)
      dot(x, y, '3e3546');
  } else if (variant === 2) {
    // Gumpalan plasma lembut.
    for (let y = 1; y < T - 1; y++) {
      for (let x = 1; x < T - 1; x++) {
        const d = ((x - 7.5) / 4.5) ** 2 + ((y - 8) / 3) ** 2;
        if (d < 1 && (x + y) % 2 === 0) dot(x, y, '3e3546');
      }
    }
  } else if (variant === 3) {
    for (const [x, y] of [
      [3, 11],
      [10, 4],
      [11, 4],
      [12, 12],
    ] as const)
      dot(x, y, '6e2727');
  }
  return r;
}

/**
 * Warna dinding menurut kedalaman d (0 = tepi luar layar, 15 = tepi dalam arena) dan posisi
 * sepanjang dinding a (0..15). Kolom a=0 dan a=15 identik di semua varian agar tersambung.
 */
function wallColor(d: number, a: number, variant: number): string {
  if (d <= 3) {
    const speck =
      variant === 0 ? (a === 5 && d === 1) || (a === 11 && d === 2) : a === 8 && d === 2;
    return speck ? '45293f' : '2e222f';
  }
  if (d === 4) return '45293f';
  if (d === 15) return '2e222f';
  if (d === 14) return '6e2727';
  // Pita sel endotel (d 5..13): satu sel per tile, celah di sambungan tile.
  const u = (a - 7.5) / 7;
  const v = (d - 9) / 4.4;
  const cell = u ** 4 + v ** 2;
  if (cell > 1) return '6e2727';
  const nx = variant === 0 ? 7.5 : 6;
  if (((a - nx) / 2.6) ** 2 + ((d - 9.5) / 1.4) ** 2 < 1) return '7a3045';
  if (v < -0.45) return '6e2727';
  if (v > 0.35) return 'b33831';
  return 'ae2334';
}

type Side = 'top' | 'bottom' | 'left' | 'right';
type Corner = 'tl' | 'tr' | 'bl' | 'br';

function wallTile(side: Side, variant: number): Raster {
  const r = new Raster(T, T);
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const d = side === 'top' ? y : side === 'bottom' ? 15 - y : side === 'left' ? x : 15 - x;
      const a = side === 'top' || side === 'bottom' ? x : y;
      r.set(x, y, wallColor(d, a, variant));
    }
  }
  return r;
}

/** Sudut: sambungan miter antara dua sisi. */
function cornerTile(corner: Corner): Raster {
  const r = new Raster(T, T);
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const dx = corner === 'tl' || corner === 'bl' ? x : 15 - x;
      const dy = corner === 'tl' || corner === 'tr' ? y : 15 - y;
      r.set(x, y, wallColor(Math.min(dx, dy), Math.max(dx, dy), 0));
    }
  }
  return r;
}

/** Urutan tile di tileset 4x4 (indeks = gid - 1). */
export const TILE_ORDER = [
  'floor0',
  'floor1',
  'floor2',
  'floor3',
  'top0',
  'top1',
  'bottom0',
  'bottom1',
  'left0',
  'left1',
  'right0',
  'right1',
  'tl',
  'tr',
  'bl',
  'br',
] as const;

function tileFor(name: (typeof TILE_ORDER)[number]): Raster {
  const m = /^(floor|top|bottom|left|right)(\d)$/.exec(name);
  if (!m) return cornerTile(name as Corner);
  const v = Number(m[2]);
  return m[1] === 'floor' ? floorTile(v) : wallTile(m[1] as Side, v);
}

const gid = (name: (typeof TILE_ORDER)[number]): number => TILE_ORDER.indexOf(name) + 1;

function buildLayers() {
  const rng = mulberry32(2026);
  const empty = () => new Array<number>(COLS * ROWS).fill(0);
  const floor = empty();
  const walls = empty();
  const bottom = empty();
  for (let i = 0; i < floor.length; i++) {
    const p = rng();
    floor[i] = gid(p < 0.64 ? 'floor0' : p < 0.82 ? 'floor1' : p < 0.92 ? 'floor2' : 'floor3');
  }
  const pick = (a: 'top' | 'bottom' | 'left' | 'right') =>
    gid(`${a}${rng() < 0.65 ? 0 : 1}` as (typeof TILE_ORDER)[number]);
  const set = (layer: number[], col: number, row: number, id: number) => {
    layer[row * COLS + col] = id;
  };
  for (let c = 1; c < COLS - 1; c++) set(walls, c, 0, pick('top'));
  // Dinding samping sampai baris 21 (y 336..352); dinding bawah menimpanya mulai y 344.
  for (let row = 1; row <= 21; row++) {
    set(walls, 0, row, pick('left'));
    set(walls, COLS - 1, row, pick('right'));
  }
  set(walls, 0, 0, gid('tl'));
  set(walls, COLS - 1, 0, gid('tr'));
  // Layer bawah digeser 8 px: baris 21 -> y 344, tepat di batas arena gameplay.
  for (let c = 1; c < COLS - 1; c++) set(bottom, c, 21, pick('bottom'));
  set(bottom, 0, 21, gid('bl'));
  set(bottom, COLS - 1, 21, gid('br'));
  return [
    { name: 'floor', data: floor, offsety: 0 },
    { name: 'walls', data: walls, offsety: 0 },
    { name: 'wall_bottom', data: bottom, offsety: 8 },
  ];
}

function main(): void {
  const dir = join(root, 'art-source', 'tiles', ID);
  mkdirSync(join(dir, 'export'), { recursive: true });
  mkdirSync(join(dir, 'preview'), { recursive: true });

  const tiles = TILE_ORDER.map(tileFor).map(recolor);
  const sheet = new Raster(T * 4, T * 4);
  tiles.forEach((t, i) => sheet.blit(t, (i % 4) * T, Math.floor(i / 4) * T));
  writeFileSync(join(dir, 'export', `${ID}.png`), sheet.toPng());

  const layers = buildLayers();
  const tmj = {
    type: 'map',
    version: '1.10',
    orientation: 'orthogonal',
    renderorder: 'right-down',
    infinite: false,
    width: COLS,
    height: ROWS,
    tilewidth: T,
    tileheight: T,
    nextlayerid: layers.length + 1,
    nextobjectid: 1,
    tilesets: [
      {
        firstgid: 1,
        name: 'vessel',
        image: `${ID}.png`,
        imagewidth: T * 4,
        imageheight: T * 4,
        tilewidth: T,
        tileheight: T,
        tilecount: TILE_ORDER.length,
        columns: 4,
        margin: 0,
        spacing: 0,
      },
    ],
    layers: layers.map((l, i) => ({
      id: i + 1,
      type: 'tilelayer',
      name: l.name,
      width: COLS,
      height: ROWS,
      x: 0,
      y: 0,
      offsetx: 0,
      offsety: l.offsety,
      opacity: 1,
      visible: true,
      data: l.data,
    })),
  };
  writeFileSync(join(dir, 'export', `${ID}.tmj`), JSON.stringify(tmj) + '\n');

  // Pratinjau tileset 8x dengan jarak antar tile.
  const Z = 8;
  const cell = T * Z + 6;
  const view = new Raster(cell * 4 + 6, cell * 4 + 6);
  view.fill('ffffff');
  tiles.forEach((t, i) => view.blit(t, 6 + (i % 4) * cell, 6 + Math.floor(i / 4) * cell, Z));
  writeFileSync(join(dir, 'preview', 'tileset.png'), view.toPng());

  // Uji sambungan 8x8 tile lantai acak (acceptance A.4), skala 4x.
  const rng = mulberry32(99);
  const seam = new Raster(T * 8 * 4, T * 8 * 4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) seam.blit(tiles[Math.floor(rng() * 4)]!, x * T * 4, y * T * 4, 4);
  }
  writeFileSync(join(dir, 'preview', 'seam-test.png'), seam.toPng());
  console.log(`OK ${ID}: ${TILE_ORDER.length} tile ${T}x${T}, peta ${COLS}x${ROWS}, 3 layer`);

  if (!LUNG) redBloodCell();
}

/** Sel darah merah (cakram bikonkaf) berguling pelan — hiasan latar, sengaja redup. */
function redBloodCell(): void {
  const S = 14;
  const frames: ExportFrame[] = [5.6, 4.2, 2.8, 4.2].map((ry) => {
    const r = new Raster(S, S);
    const c = S / 2;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x + 0.5 - c) / 5.6;
        const dy = (y + 0.5 - c) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        let col = '6e2727';
        if (d < 0.22)
          col = '45293f'; // lekukan tengah
        else if (dx + dy < -0.55) col = '7a3045';
        r.set(x, y, col);
      }
    }
    return { tag: 'idle', raster: r, ms: 260 };
  });
  exportSprite('deco_rbc', S, frames, 'body-defense/tools/tiles/generate-tiles.ts');
}

main();
