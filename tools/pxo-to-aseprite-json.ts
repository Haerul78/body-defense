// Pemakaian:
//   node tools/pxo-to-aseprite-json.ts <proyek.pxo> --png <sheet.png> [--out <sheet.json>] [--scale N]
// Membaca .pxo, memvalidasi profil ekspor, mencocokkan ukuran PNG hasil CLI Pixelorama,
// lalu menulis JSON format Aseprite yang dimuat Phaser lewat `this.load.aseprite`.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { PNG } from 'pngjs';
import { convertPxo, PxoError, readPxo } from './lib/pxo.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    png: { type: 'string' },
    out: { type: 'string' },
    scale: { type: 'string', default: '1' },
  },
});

const pxoPath = positionals[0];
if (!pxoPath || !values.png) {
  console.error(
    'Pemakaian: node tools/pxo-to-aseprite-json.ts <proyek.pxo> --png <sheet.png> [--out x.json] [--scale N]',
  );
  process.exit(2);
}

try {
  const project = readPxo(readFileSync(pxoPath));
  const json = convertPxo(project, {
    imageName: basename(values.png),
    scale: Number(values.scale),
  });

  const png = PNG.sync.read(readFileSync(values.png));
  const { w, h } = json.meta.size;
  if (png.width !== w || png.height !== h) {
    throw new PxoError(
      `Ukuran PNG ${png.width}x${png.height} tidak sama dengan yang diharapkan ${w}x${h} ` +
        `(${Object.keys(json.frames).length} frame). Pastikan PNG diekspor dari .pxo yang sama dan --scale sesuai.`,
    );
  }

  const out = values.out ?? values.png.replace(/\.png$/i, '.json');
  writeFileSync(out, JSON.stringify(json, null, 2) + '\n');
  console.log(
    `OK ${out}: ${Object.keys(json.frames).length} frame, tag [${json.meta.frameTags.map((t) => t.name).join(', ')}]`,
  );
} catch (e) {
  console.error(`GAGAL: ${(e as Error).message}`);
  process.exit(1);
}
