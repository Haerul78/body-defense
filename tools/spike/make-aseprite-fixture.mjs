// Membuat fixture sheet + JSON format Aseprite (json-hash) untuk spike Phase A.
// Output: public/assets/spike/blob.png + blob.json (4 frame 32x32, tag idle 0-1, hit 2-3).
// Jalankan: npm run spike:fixture
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'public', 'assets', 'spike');
const W = 32;
const H = 32;
const FRAMES = 4;
const durations = [100, 150, 80, 80];

// Warna diambil dari Resurrect 64 (outline gelap, tubuh cyan, highlight putih).
const OUTLINE = [0x2e, 0x22, 0x2f];
const BODY = [0x0e, 0xaf, 0x9b];
const LIGHT = [0xff, 0xff, 0xff];

const png = new PNG({ width: W * FRAMES, height: H });
png.data.fill(0);

function put(x, y, [r, g, b]) {
  const i = (png.width * y + x) << 2;
  png.data[i] = r;
  png.data[i + 1] = g;
  png.data[i + 2] = b;
  png.data[i + 3] = 255;
}

for (let f = 0; f < FRAMES; f++) {
  const radius = f === 1 ? 11 : 10; // idle "bernapas"
  const flash = f >= 2; // hit = flash putih
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - W / 2, y + 0.5 - H / 2);
      if (d <= radius - 1) put(f * W + x, y, flash ? LIGHT : BODY);
      else if (d <= radius) put(f * W + x, y, OUTLINE);
    }
  }
}

const frames = {};
for (let i = 0; i < FRAMES; i++) {
  frames[String(i)] = {
    frame: { x: i * W, y: 0, w: W, h: H },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: W, h: H },
    sourceSize: { w: W, h: H },
    duration: durations[i],
  };
}
const json = {
  frames,
  meta: {
    app: 'body-defense/tools/spike/make-aseprite-fixture.mjs',
    version: '1',
    image: 'blob.png',
    format: 'RGBA8888',
    size: { w: W * FRAMES, h: H },
    scale: '1',
    frameTags: [
      { name: 'idle', from: 0, to: 1, direction: 'forward' },
      { name: 'hit', from: 2, to: 3, direction: 'forward' },
    ],
  },
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'blob.png'), PNG.sync.write(png));
writeFileSync(join(outDir, 'blob.json'), JSON.stringify(json, null, 2) + '\n');
console.log(`fixture ditulis ke ${outDir}`);
