// SPIKE-4: ekspor .pxo asli lewat CLI headless Pixelorama, konversi ke JSON Aseprite,
// dan siapkan hasilnya untuk diuji muat di Phaser (tests/e2e/spike.spec.ts SPIKE-4).
// Pemakaian: node tools/spike/pixelorama-spike.ts <file.pxo>
// Lokasi Pixelorama: env PIXELORAMA_PATH, atau default %LOCALAPPDATA%\Programs\Pixelorama-1.2.4\...
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { convertPxo, readPxo } from '../lib/pxo.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pxoArg = process.argv[2];
if (!pxoArg) {
  console.error('Pemakaian: node tools/spike/pixelorama-spike.ts <file.pxo>');
  process.exit(2);
}
const pxo = resolve(pxoArg);
const exe =
  process.env.PIXELORAMA_PATH ??
  join(
    process.env.LOCALAPPDATA ?? '',
    'Programs',
    'Pixelorama-1.2.4',
    'Pixelorama-Windows-64bit',
    'Pixelorama.exe',
  );
if (!existsSync(exe)) throw new Error(`Pixelorama tidak ditemukan: ${exe}`);
if (!existsSync(pxo)) throw new Error(`File .pxo tidak ditemukan: ${pxo}`);

// Folder output dikosongkan dulu: CLI memperlakukan argumen yang berupa file yang SUDAH ADA
// sebagai input tambahan, jadi PNG lama bisa ikut terbuka (addendum A.2).
const outDir = join(root, 'public', 'assets', 'spike', 'pxo');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const png = join(outDir, 'spike_pxo.png');

const t0 = Date.now();
const r = spawnSync(exe, ['--headless', '--quit', '--', pxo, '--spritesheet', '-o', png], {
  encoding: 'utf8',
  timeout: 120_000,
});
const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`Pixelorama selesai dalam ${secs}s, exit=${r.status}, signal=${r.signal ?? '-'}`);
const stdoutTail = (r.stdout ?? '').trim().split(/\r?\n/).slice(-5).join('\n');
if (stdoutTail) console.log(`stdout (akhir):\n${stdoutTail}`);
const godotErrors = (r.stderr ?? '').split(/\r?\n/).filter((l) => l.startsWith('ERROR:'));
console.log(`stderr: ${godotErrors.length} baris ERROR Godot`);
if (!existsSync(png)) {
  console.error(`GAGAL: PNG tidak dibuat (${png}). stderr:\n${(r.stderr ?? '').slice(0, 2000)}`);
  process.exit(1);
}

const project = readPxo(readFileSync(pxo));
const json = convertPxo(project, { imageName: 'spike_pxo.png' });
const sheet = PNG.sync.read(readFileSync(png));
if (sheet.width !== json.meta.size.w || sheet.height !== json.meta.size.h) {
  console.error(
    `GAGAL: PNG ${sheet.width}x${sheet.height} != perkiraan konverter ${json.meta.size.w}x${json.meta.size.h}`,
  );
  process.exit(1);
}
writeFileSync(join(outDir, 'spike_pxo.json'), JSON.stringify(json, null, 2) + '\n');

// Statistik piksel per frame: memastikan frame tidak kosong dan alpha biner.
const W = project.size_x;
const frameStats = Object.keys(json.frames).map((i) => {
  let opaque = 0;
  let semi = 0;
  for (let y = 0; y < sheet.height; y++) {
    for (let x = Number(i) * W; x < (Number(i) + 1) * W; x++) {
      const a = sheet.data[((sheet.width * y + x) << 2) + 3] ?? 0;
      if (a === 255) opaque++;
      else if (a > 0) semi++;
    }
  }
  return { frame: Number(i), opaque, semiTransparent: semi };
});
const summary = {
  pixelorama: 'Pixelorama v1.2.4 (headless CLI)',
  seconds: Number(secs),
  exitCode: r.status,
  size: { w: project.size_x, h: project.size_y },
  fps: project.fps,
  frames: Object.values(json.frames).map((f) => f.duration),
  tags: json.meta.frameTags,
  frameStats,
};
writeFileSync(join(outDir, 'spike-summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
console.log(`OK: ${png} + spike_pxo.json siap. Lanjut: npx playwright test -g SPIKE-4`);
