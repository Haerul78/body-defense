// Membangun elemen UI dari Kenney Pixel UI Pack (CC0) dengan warna Resurrect 64.
// Pemakaian: node tools/ui/build-ui.ts
// Output: art-source/ui/export/*.png + ui.json (inset 9-slice) dan preview/ui-sheet.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Raster } from '../lib/raster.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(root, 'art-source', 'vendor', 'kenney-pixel-ui', '9-Slice');
const OUT = join(root, 'art-source', 'ui');

/** Peta warna asli Kenney -> Resurrect 64. Warna yang tidak dipetakan dianggap error. */
function recolor(src: Raster, map: Record<string, string>): Raster {
  const out = new Raster(src.width, src.height);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const h = src.hex(x, y);
      if (!h) continue;
      const to = map[h];
      if (!to) throw new Error(`warna ${h} belum dipetakan`);
      out.set(x, y, to);
    }
  }
  return out;
}

// Kenney Colored/blue: 1989b8 bingkai, 35baf3 bibir terang, 1ea7e1 isi, 166e93 bayangan bawah.
const BUTTON = { '1989b8': '2e222f', '35baf3': '8ff8e2', '1ea7e1': '0eaf9b', '166e93': '0b5e65' };
const BUTTON_HOVER = {
  '1989b8': '2e222f',
  '35baf3': 'ffffff',
  '1ea7e1': '30e1b9',
  '166e93': '0b8a8f',
};
const BUTTON_DISABLED = {
  '1989b8': '2e222f',
  '35baf3': '7f708a',
  '1ea7e1': '625565',
  '166e93': '3e3546',
};
// Kenney space: 7cadc5 bingkai, a5cae0 bibir, 6486af isi.
const PANEL = { '7cadc5': '2e222f', a5cae0: '625565', '6486af': '3e3546' };

const items: {
  key: string;
  file: string;
  map: Record<string, string>;
  inset: [number, number, number, number];
}[] = [
  { key: 'ui_button', file: 'Colored/blue.png', map: BUTTON, inset: [3, 3, 3, 4] },
  { key: 'ui_button_hover', file: 'Colored/blue.png', map: BUTTON_HOVER, inset: [3, 3, 3, 4] },
  { key: 'ui_button_pressed', file: 'Colored/blue_pressed.png', map: BUTTON, inset: [3, 3, 3, 1] },
  {
    key: 'ui_button_disabled',
    file: 'Colored/blue.png',
    map: BUTTON_DISABLED,
    inset: [3, 3, 3, 4],
  },
  { key: 'ui_panel', file: 'space.png', map: PANEL, inset: [3, 3, 3, 3] },
];

mkdirSync(join(OUT, 'export'), { recursive: true });
mkdirSync(join(OUT, 'preview'), { recursive: true });
const meta: Record<string, { left: number; right: number; top: number; bottom: number }> = {};
const rasters: Raster[] = [];
for (const it of items) {
  const r = recolor(Raster.read(join(SRC, it.file)), it.map);
  writeFileSync(join(OUT, 'export', `${it.key}.png`), r.toPng());
  const [left, right, top, bottom] = it.inset;
  meta[it.key] = { left, right, top, bottom };
  rasters.push(r);
  console.log(`OK ${it.key} (${r.width}x${r.height}) <- Kenney ${it.file}`);
}
writeFileSync(
  join(OUT, 'export', 'ui.json'),
  JSON.stringify(
    { source: 'Kenney Pixel UI Pack (CC0), diwarnai ulang ke Resurrect 64', nineSlice: meta },
    null,
    2,
  ) + '\n',
);

// Lembar kontak 4x di atas latar game.
const Z = 4;
const sheet = new Raster(items.length * (48 * Z + 8) + 8, 48 * Z + 16);
sheet.fill('12090d');
rasters.forEach((r, i) => sheet.blit(r, 8 + i * (48 * Z + 8), 8, Z));
writeFileSync(join(OUT, 'preview', 'ui-sheet.png'), sheet.toPng());
console.log('preview: art-source/ui/preview/ui-sheet.png');
