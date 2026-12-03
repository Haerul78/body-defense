/**
 * Membungkus build produksi (dist/) menjadi zip untuk diunggah (Phase H): index.html di akar zip,
 * seperti yang diminta itch.io. Tidak mengunggah apa pun.
 *
 * Jalankan: npm run release:zip
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { zipSync, type Zippable } from 'fflate';

const DIST = 'dist';
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const OUT = `release/body-defense-${version}-web.zip`;

const files = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name))
  .sort();

const entries: Zippable = {};
for (const file of files) {
  const name = relative(DIST, file).split(sep).join('/');
  // Gambar dan audio sudah terkompresi: disimpan apa adanya.
  entries[name] = [readFileSync(file), { level: /\.(png|ogg|m4a)$/.test(name) ? 0 : 9 }];
}
for (const required of ['index.html', 'THIRD-PARTY-LICENSES.txt'])
  if (!(required in entries)) throw new Error(`${required} tidak ada di ${DIST}/`);

const zip = zipSync(entries);
mkdirSync('release', { recursive: true });
writeFileSync(OUT, zip);
console.log(`${OUT}: ${files.length} berkas, ${(zip.length / 1e6).toFixed(2)} MB`);
