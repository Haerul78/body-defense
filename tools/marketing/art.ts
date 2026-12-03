/**
 * Gambar halaman rilis (Phase H): sampul 630×500 dan ikon, disusun dari sprite final project.
 * Digambar pada kanvas kecil lalu diperbesar bilangan bulat tanpa penghalusan.
 * Keluaran di art-source/marketing/export/ (draf; ikon baru dipasang setelah disetujui).
 *
 * Jalankan: node tools/marketing/art.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const OUT = 'art-source/marketing/export';

const dataUrl = (path: string, mime = 'image/png'): string =>
  `data:${mime};base64,${readFileSync(path).toString('base64')}`;

const SPRITES = {
  neutrophil: 'char_neutrophil',
  macrophage: 'char_macrophage',
  tcell: 'char_tcell',
  eye: 'char_neutrophil_eye',
  boss: 'boss_sepsis',
  bacil: 'enemy_bacil',
  coccus: 'enemy_coccus',
  influenza: 'enemy_influenza',
  splitter: 'enemy_splitter',
  spore: 'enemy_spore',
  shot: 'proj_player',
  enemyShot: 'proj_enemy',
  rbc: 'deco_rbc',
} as const;

const sources = {
  images: {
    ...Object.fromEntries(
      Object.entries(SPRITES).map(([k, id]) => [k, dataUrl(`public/assets/sprites/${id}.png`)]),
    ),
    tiles: dataUrl('public/assets/tiles/tiles_world1_vessel.png'),
  },
  map: JSON.parse(readFileSync('public/assets/tiles/tiles_world1_vessel.tmj', 'utf8')) as {
    width: number;
    height: number;
    layers: { type: string; data: number[] }[];
  },
  font: dataUrl('public/assets/fonts/PressStart2P-Regular.ttf', 'font/ttf'),
};

const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(async ({ images, map, font }) => {
  const face = new FontFace('PS2P', `url(${font})`);
  document.fonts.add(await face.load());
  const img: Record<string, HTMLImageElement> = {};
  for (const [key, src] of Object.entries(images as Record<string, string>)) {
    const el = new Image();
    el.src = src;
    await el.decode();
    img[key] = el;
  }
  const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    return [c, g];
  };
  const scaled = (src: HTMLCanvasElement, factor: number): string => {
    const [c, g] = canvas(src.width * factor, src.height * factor);
    g.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  };

  // Arena penuh dari peta Tiled, lalu keempat sudutnya dirapatkan menjadi bingkai sampul.
  const [arena, ag] = canvas(640, 360);
  for (const layer of map.layers) {
    if (layer.type !== 'tilelayer') continue;
    layer.data.forEach((gid, i) => {
      if (!gid) return;
      const t = gid - 1;
      ag.drawImage(
        img.tiles!,
        (t % 4) * 16,
        Math.floor(t / 4) * 16,
        16,
        16,
        (i % map.width) * 16,
        Math.floor(i / map.width) * 16,
        16,
        16,
      );
    });
  }
  const W = 315;
  const H = 250;
  const [cover, g] = canvas(W, H);
  const lw = Math.ceil(W / 2);
  const th = Math.ceil(H / 2);
  for (const [sx, dx, w] of [
    [0, 0, lw],
    [640 - (W - lw), lw, W - lw],
  ] as const)
    for (const [sy, dy, h] of [
      [0, 0, th],
      [352 - (H - th), th, H - th],
    ] as const)
      g.drawImage(arena, sx, sy, w, h, dx, dy, w, h);

  /** Gambar satu frame sheet horizontal, berpusat di (x, y). */
  const sprite = (key: string, size: number, frame: number, x: number, y: number): void => {
    g.drawImage(img[key]!, frame * size, 0, size, size, x - size / 2, y - size / 2, size, size);
  };
  /** Sel pemain beserta matanya; frame mata 0 = kanan, searah jarum jam. */
  const cell = (key: string, x: number, y: number, ax: number, ay: number, frame: number): void => {
    sprite(key, 32, 0, x, y);
    sprite('eye', 8, frame, Math.round(x + ax * 5), Math.round(y + ay * 5));
  };

  for (const [x, y] of [
    [34, 104],
    [150, 112],
    [292, 192],
    [118, 222],
    [236, 216],
  ] as const)
    sprite('rbc', 14, 0, x, y);

  sprite('boss', 96, 6, 224, 158);
  for (const [x, y] of [
    [168, 124],
    [162, 190],
    [280, 122],
    [282, 196],
    [224, 104],
  ] as const)
    sprite('enemyShot', 8, 0, x, y);

  cell('neutrophil', 82, 164, 1, 0, 0);
  cell('macrophage', 46, 130, 0.9, 0.4, 1);
  cell('tcell', 50, 204, 0.9, -0.4, 7);
  for (const [x, y] of [
    [106, 164],
    [124, 163],
    [144, 164],
    [80, 143],
    [86, 190],
  ] as const)
    sprite('shot', 8, 0, x, y);

  sprite('influenza', 26, 0, 284, 98);
  sprite('splitter', 26, 0, 292, 156);
  sprite('bacil', 24, 0, 140, 206);
  sprite('spore', 24, 0, 180, 212);
  sprite('coccus', 16, 0, 262, 214);
  sprite('coccus', 16, 0, 278, 204);
  sprite('coccus', 16, 0, 140, 106);

  const title = (text: string, y: number, color: string): void => {
    g.font = '32px PS2P';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const x = Math.round(W / 2);
    g.fillStyle = '#12090d';
    for (let dx = -3; dx <= 3; dx++)
      for (let dy = -3; dy <= 6; dy++) g.fillText(text, x + dx, y + dy);
    g.fillStyle = color;
    g.fillText(text, x, y);
  };
  title('BODY', 22, '#f4e6e9');
  title('DEFENSE', 58, '#5fd3c4');

  // Ikon: Neutrofil menghadap kanan, dipotong 24×24 dari tengah frame 32×32.
  const [icon, ig] = canvas(24, 24);
  ig.drawImage(img.neutrophil!, 4, 4, 24, 24, 0, 0, 24, 24);
  ig.drawImage(img.eye!, 0, 0, 8, 8, 13, 8, 8, 8);

  return {
    'cover-630x500.png': scaled(cover, 2),
    'icon-48.png': scaled(icon, 2),
    'icon-192.png': scaled(icon, 8),
  };
}, sources);
await browser.close();

mkdirSync(OUT, { recursive: true });
for (const [name, url] of Object.entries(out)) {
  writeFileSync(join(OUT, name), Buffer.from(url.split(',')[1]!, 'base64'));
  console.log(`${OUT}/${name}`);
}
