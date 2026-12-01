// QC tileset (addendum A.4): ukuran, alpha, palet, sambungan, peta Tiled, dan keterbacaan
// semua aktor di atas lantai. Tidak pernah mengubah asset.
// Pemakaian: node tools/qc/tileset-qc.ts <id>
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hexToRgb, loadPalette, Raster } from '../lib/raster.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const id = process.argv[2] ?? 'tiles_world1_vessel';
const dir = join(root, 'art-source', 'tiles', id);
const pngBytes = readFileSync(join(dir, 'export', `${id}.png`));
const tmjBytes = readFileSync(join(dir, 'export', `${id}.tmj`));
const sheet = Raster.read(join(dir, 'export', `${id}.png`));
interface Layer {
  name: string;
  data: number[];
  width: number;
  height: number;
  offsety: number;
}
const map = JSON.parse(tmjBytes.toString()) as {
  width: number;
  height: number;
  tilewidth: number;
  tilesets: { tilecount: number; columns: number; imagewidth: number; image: string }[];
  layers: Layer[];
};
const T = 16;
const checks: { gate: string; name: string; level: 'OK' | 'ERROR' | 'WARN'; detail: string }[] = [];
const add = (
  gate: string,
  name: string,
  ok: boolean,
  detail: string,
  level: 'ERROR' | 'WARN' = 'ERROR',
) => checks.push({ gate, name, level: ok ? 'OK' : level, detail });

const count = map.tilesets[0]!.tilecount;
const tile = (i: number): Raster => {
  const r = new Raster(T, T);
  const ox = (i % 4) * T;
  const oy = Math.floor(i / 4) * T;
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const h = sheet.hex(ox + x, oy + y);
      if (h) r.set(x, y, h);
    }
  }
  return r;
};
const tiles = Array.from({ length: count }, (_, i) => tile(i));

add(
  'T1',
  'Ukuran kelipatan 16',
  sheet.width % T === 0 && sheet.height % T === 0 && count === 16,
  `${sheet.width}x${sheet.height}, ${count} tile`,
);

let transparent = 0;
for (let i = 3; i < sheet.data.length; i += 4) if (sheet.data[i] !== 255) transparent++;
add('T2', 'Semua tile opak', transparent === 0, `${transparent} piksel tidak opak`);

const palette = new Set(loadPalette());
const used = new Set<string>();
for (let y = 0; y < sheet.height; y++)
  for (let x = 0; x < sheet.width; x++) used.add(sheet.hex(x, y) ?? '');
used.delete('');
const off = [...used].filter((c) => !palette.has(c));
add(
  'T3',
  'Palet Resurrect 64',
  off.length === 0,
  off.length ? off.join(' ') : `${used.size} warna`,
);

// T4 lantai: seluruh piksel tepi sama -> kombinasi apa pun mulus.
const floorBase = tiles[0]!.hex(0, 0)!;
let badEdge = 0;
for (let i = 0; i < 4; i++) {
  for (let k = 0; k < T; k++) {
    for (const [x, y] of [
      [k, 0],
      [k, 15],
      [0, k],
      [15, k],
    ] as const) {
      if (tiles[i]!.hex(x, y) !== floorBase) badEdge++;
    }
  }
}
add('T4', 'Sambungan lantai', badEdge === 0, `${badEdge} piksel tepi berbeda dari warna dasar`);

// T5 dinding: kolom/baris sambungan identik antar varian dan di kedua ujung.
const line = (t: Raster, horizontal: boolean, at: number): string =>
  Array.from({ length: T }, (_, k) => (horizontal ? t.hex(at, k) : t.hex(k, at))).join(',');
const sides: [string, number, boolean][] = [
  ['top', 4, true],
  ['bottom', 6, true],
  ['left', 8, false],
  ['right', 10, false],
];
const wallProblems: string[] = [];
for (const [name, first, horizontal] of sides) {
  const edges = [first, first + 1].flatMap((i) => [
    line(tiles[i]!, horizontal, 0),
    line(tiles[i]!, horizontal, 15),
  ]);
  if (new Set(edges).size !== 1) wallProblems.push(name);
}
add(
  'T5',
  'Sambungan dinding',
  wallProblems.length === 0,
  wallProblems.length ? `tidak tersambung: ${wallProblems}` : '4 sisi x 2 varian',
);

// T6 sudut menyambung ke kedua sisinya.
const cornerOk =
  line(tiles[12]!, true, 15) === line(tiles[4]!, true, 0) &&
  line(tiles[12]!, false, 15) === line(tiles[8]!, false, 0) &&
  line(tiles[13]!, true, 0) === line(tiles[4]!, true, 15) &&
  line(tiles[14]!, true, 15) === line(tiles[6]!, true, 0) &&
  line(tiles[15]!, true, 0) === line(tiles[6]!, true, 15);
add(
  'T6',
  'Sambungan sudut',
  cornerOk,
  cornerOk ? 'sudut menyambung ke sisi' : 'ada sudut tidak tersambung',
);

// T7 peta Tiled: gid valid, lantai penuh, dinding menempel di batas arena gameplay (16, 16, 624, 344).
const gidsOk = map.layers.every(
  (l) => l.data.length === l.width * l.height && l.data.every((g) => g >= 0 && g <= count),
);
const floor = map.layers.find((l) => l.name === 'floor');
const bottom = map.layers.find((l) => l.name === 'wall_bottom');
const bottomRow = bottom ? Math.floor(bottom.data.findIndex((g) => g > 0) / bottom.width) : -1;
const bottomY = bottom ? bottomRow * T + bottom.offsety : -1;
add(
  'T7',
  'Peta Tiled',
  gidsOk &&
    !!floor &&
    floor.data.every((g) => g >= 1 && g <= 4) &&
    map.width * T === 640 &&
    bottomY === 344,
  `${map.width}x${map.height}, dinding bawah mulai y=${bottomY} (arena 344)`,
);

// T8 keterbacaan: tiap aktor kontras >= 3:1 terhadap rata-rata lantai sebenarnya.
const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
let sum = 0;
let n = 0;
for (const g of floor?.data ?? []) {
  const t = tiles[g - 1]!;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      sum += luminance(t.hex(x, y)!);
      n++;
    }
}
const bg = sum / n;
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const actors: string[] = [];
let weakest = Infinity;
const weak: string[] = [];
for (const file of readdirSync(join(root, 'docs', 'assets', 'specs'))) {
  const spec = JSON.parse(readFileSync(join(root, 'docs', 'assets', 'specs', file), 'utf8')) as {
    id: string;
    category: string;
    frameSize: number;
    outline: string;
    source: string;
  };
  if (!['enemy', 'player', 'pickup', 'projectile', 'vfx'].includes(spec.category)) continue;
  const s = Raster.read(join(root, spec.source));
  let lum = 0;
  let m = 0;
  for (const includeOutline of [false, true]) {
    for (let y = 0; y < spec.frameSize; y++) {
      for (let x = 0; x < spec.frameSize; x++) {
        const h = s.hex(x, y);
        if (h && (includeOutline || h !== spec.outline)) {
          lum += luminance(h);
          m++;
        }
      }
    }
    if (m > 0) break;
  }
  const r = ratio(lum / m, bg);
  actors.push(`${spec.id} ${r.toFixed(1)}`);
  weakest = Math.min(weakest, r);
  if (r < 3) weak.push(`${spec.id} ${r.toFixed(2)}:1`);
}
add(
  'T8',
  'Keterbacaan aktor di lantai',
  weak.length === 0,
  weak.length
    ? `di bawah 3:1: ${weak.join(', ')}`
    : `${actors.length} aktor, terendah ${weakest.toFixed(2)}:1`,
);

// T9 hiasan latar tidak boleh bersaing dengan aktor.
const deco = join(root, 'art-source', 'sprites', 'deco_rbc', 'export', 'deco_rbc.png');
if (existsSync(deco)) {
  const s = Raster.read(deco);
  let lum = 0;
  let m = 0;
  for (let y = 0; y < s.height; y++)
    for (let x = 0; x < s.width; x++) {
      const h = s.hex(x, y);
      if (h) {
        lum += luminance(h);
        m++;
      }
    }
  const r = ratio(lum / m, bg);
  add('T9', 'Sel darah merah tetap di latar', r < 2, `kontras ${r.toFixed(2)}:1 (harus < 2:1)`);
}

const errors = checks.filter((c) => c.level === 'ERROR').length;
const warns = checks.filter((c) => c.level === 'WARN').length;
console.log(`== ${id}  (${errors} ERROR, ${warns} WARN)`);
for (const c of checks)
  console.log(`${c.level.padEnd(5)} ${c.gate.padEnd(3)} ${c.name.padEnd(32)} ${c.detail}`);
console.log(`   per aktor: ${actors.join(' | ')}`);

const hash = createHash('sha256').update(pngBytes).update(tmjBytes).digest('hex').slice(0, 16);
writeFileSync(
  join(dir, 'preview', 'qc.json'),
  JSON.stringify({ id, hash, checks }, null, 2) + '\n',
);
const statusPath = join(root, 'docs', 'assets', 'status.json');
const status = JSON.parse(readFileSync(statusPath, 'utf8')) as {
  assets: Record<string, Record<string, unknown>>;
};
const prev = status.assets[id] ?? {};
const keep = (prev.status === 'approved' || prev.status === 'integrated') && prev.hash === hash;
status.assets[id] = keep
  ? { ...prev, qcAt: new Date().toISOString() }
  : {
      status: errors ? 'edited' : 'validated',
      hash,
      qcAt: new Date().toISOString(),
      errors,
      warnings: warns,
    };
writeFileSync(statusPath, JSON.stringify(status, null, 2) + '\n');
process.exit(errors ? 1 : 0);
