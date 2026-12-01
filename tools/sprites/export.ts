/**
 * Ekspor frame sprite -> strip PNG + JSON format Aseprite (json-hash) + lembar kontak pratinjau.
 * Dipakai bersama oleh generator musuh (generate.ts) dan props/pemain (generate-props.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Raster } from '../lib/raster.ts';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface ExportFrame {
  tag: string;
  raster: Raster;
  ms: number;
}

const CHECKER = ['3e3546', '2e222f'];
const ORGAN_BG = '3d1220'; // latar arena pembuluh darah

export function exportSprite(
  id: string,
  size: number,
  frames: ExportFrame[],
  app = 'body-defense/tools/sprites',
  zoom = 6,
): void {
  const S = size;
  const tags = [...new Set(frames.map((f) => f.tag))];
  const strip = new Raster(S * frames.length, S);
  frames.forEach((f, i) => strip.blit(f.raster, i * S, 0));

  const json = {
    frames: Object.fromEntries(
      frames.map((f, i) => [
        String(i),
        {
          frame: { x: i * S, y: 0, w: S, h: S },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: S, h: S },
          sourceSize: { w: S, h: S },
          duration: f.ms,
        },
      ]),
    ),
    meta: {
      app,
      version: '1',
      image: `${id}.png`,
      format: 'RGBA8888',
      size: { w: S * frames.length, h: S },
      scale: '1',
      frameTags: tags.map((tag) => {
        const from = frames.findIndex((f) => f.tag === tag);
        const to = from + frames.filter((f) => f.tag === tag).length - 1;
        return { name: tag, from, to, direction: 'forward' };
      }),
    },
  };

  // Lembar kontak: tiap tag 1 baris; kiri latar kotak-kotak, kanan latar organ.
  const Z = zoom;
  const maxFrames = Math.max(...tags.map((t) => frames.filter((f) => f.tag === t).length));
  const cell = S * Z + 4;
  const sheet = new Raster(cell * maxFrames * 2 + 8, cell * tags.length);
  tags.forEach((tag, row) => {
    const list = frames.filter((f) => f.tag === tag);
    for (let side = 0; side < 2; side++) {
      list.forEach((f, col) => {
        const ox = side * (cell * maxFrames + 8) + col * cell + 2;
        const oy = row * cell + 2;
        for (let y = 0; y < S * Z; y++) {
          for (let x = 0; x < S * Z; x++) {
            const bg =
              side === 0 ? CHECKER[(Math.floor(x / 12) + Math.floor(y / 12)) % 2]! : ORGAN_BG;
            sheet.set(ox + x, oy + y, bg);
          }
        }
        sheet.blit(f.raster, ox, oy, Z);
      });
    }
  });

  const dir = join(root, 'art-source', 'sprites', id);
  mkdirSync(join(dir, 'export'), { recursive: true });
  mkdirSync(join(dir, 'preview'), { recursive: true });
  writeFileSync(join(dir, 'export', `${id}.png`), strip.toPng());
  writeFileSync(join(dir, 'export', `${id}.json`), JSON.stringify(json, null, 2) + '\n');
  writeFileSync(join(dir, 'preview', `${id}-sheet.png`), sheet.toPng());
  console.log(`OK ${id}: ${frames.length} frame ${S}x${S}, tag [${tags.join(', ')}]`);
}

/** Menggambar sprite dari grid teks; karakter dipetakan ke warna, '.' = transparan. */
export function drawGrid(
  r: Raster,
  rows: readonly string[],
  colors: Record<string, string>,
  dx = 0,
  dy = 0,
): void {
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const c = colors[ch];
      if (c) r.set(dx + x, dy + y, c);
    });
  });
}
