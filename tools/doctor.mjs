// Memeriksa ketersediaan tool CLI yang dibutuhkan pipeline (dipanggil skill sebagai preflight).
// Pemakaian: npm run doctor            -> laporan
//            npm run doctor -- --strict -> exit 1 bila tool WAJIB fase saat ini hilang
//            npm run doctor -- --json   -> keluaran JSON (untuk skill)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const args = new Set(process.argv.slice(2));

/** phase: fase roadmap saat tool mulai wajib. */
const TOOLS = [
  { name: 'node', cmd: 'node', ver: ['--version'], phase: 'A', purpose: 'runtime build & skrip' },
  { name: 'git', cmd: 'git', ver: ['--version'], phase: 'A', purpose: 'versi kontrol lokal' },
  {
    name: 'ffmpeg',
    cmd: 'ffmpeg',
    ver: ['-version'],
    phase: 'F',
    purpose: 'normalisasi & encode audio',
  },
  {
    name: 'uvx',
    cmd: 'uvx',
    ver: ['--version'],
    phase: 'C',
    purpose: 'menjalankan proper-pixel-art',
  },
  {
    name: 'magick',
    cmd: 'magick',
    ver: ['-version'],
    phase: 'C',
    purpose: 'remap palet (ImageMagick)',
  },
  {
    name: 'oxipng',
    cmd: 'oxipng',
    ver: ['--version'],
    phase: 'C',
    purpose: 'optimasi PNG lossless',
  },
  {
    name: 'pixelorama',
    cmd: process.env.PIXELORAMA_PATH ?? 'Pixelorama',
    ver: ['--headless', '--quit', '--', '--version'],
    phase: 'C',
    purpose: 'editor & ekspor sheet (set PIXELORAMA_PATH ke Pixelorama.exe)',
    // Build rilis tidak menulis ke konsol (lihat addendum A.2) -> cukup cek file ada.
    fileOnly: true,
  },
  {
    name: 'libresprite',
    cmd: process.env.LIBRESPRITE_PATH ?? 'libresprite',
    ver: ['--version'],
    phase: 'opsional',
    purpose: 'cadangan ekspor sheet+JSON',
  },
  {
    name: 'rfxgen',
    cmd: 'rfxgen',
    ver: ['--version'],
    phase: 'F',
    purpose: 'generate SFX dari preset',
  },
];

function check(t) {
  if (t.fileOnly && t.cmd.includes('\\')) {
    return { found: existsSync(t.cmd), version: existsSync(t.cmd) ? '(file ada)' : null };
  }
  const r = spawnSync(t.cmd, t.ver, { encoding: 'utf8', timeout: 15000 });
  if (r.error || r.status === null || (r.status !== 0 && !r.stdout && !r.stderr))
    return { found: false, version: null };
  if (/not recognized|not found|tidak dikenali/i.test(`${r.stderr}`) && !r.stdout)
    return { found: false, version: null };
  const line = `${r.stdout || r.stderr}`.split(/\r?\n/).find((l) => l.trim()) ?? '';
  return { found: true, version: line.trim().slice(0, 80) };
}

const PHASE_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const current = process.env.BD_PHASE ?? 'A';
const results = TOOLS.map((t) => ({ ...t, ...check(t) }));
const required = (t) =>
  t.phase !== 'opsional' && PHASE_ORDER.indexOf(t.phase) <= PHASE_ORDER.indexOf(current);

if (args.has('--json')) {
  console.log(
    JSON.stringify(
      {
        phase: current,
        tools: results.map(({ name, found, version, phase, purpose }) => ({
          name,
          found,
          version,
          phase,
          purpose,
          required: required({ phase }),
        })),
      },
      null,
      2,
    ),
  );
} else {
  console.log(`Body Defense doctor - fase aktif: ${current} (ubah dengan env BD_PHASE)\n`);
  for (const t of results) {
    const mark = t.found ? 'OK  ' : required(t) ? 'HILANG' : '--  ';
    console.log(
      `${mark.padEnd(7)}${t.name.padEnd(12)} [fase ${t.phase}] ${t.found ? t.version : t.purpose}`,
    );
  }
}

const missing = results.filter((t) => !t.found && required(t));
if (args.has('--strict') && missing.length) process.exit(1);
