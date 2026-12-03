// Siklus akhir asset (addendum A.4/A.5): approve -> integrate.
// Pemakaian:
//   node tools/assets/integrate.ts approve <id...> --note "<catatan>"   (setelah pengguna menyetujui di chat)
//   node tools/assets/integrate.ts integrate                            (salin semua asset 'approved' ke public/)
// Hanya asset berstatus 'approved' yang disalin; sprite diverifikasi hash-nya sama dengan saat disetujui.
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const statusPath = join(root, 'docs', 'assets', 'status.json');

type Entry = Record<string, unknown> & { status: string; hash?: string };
const status = JSON.parse(readFileSync(statusPath, 'utf8')) as { assets: Record<string, Entry> };

const APP_ICON: [string, string][] = [48, 192].map((size) => [
  `art-source/marketing/export/icon-${size}.png`,
  `public/assets/icons/icon-${size}.png`,
]);

/** Peta asset -> pasangan [sumber, tujuan] relatif terhadap root. */
function filesFor(id: string): [string, string][] {
  if (id === 'app_icon') return APP_ICON;
  if (existsSync(join(root, 'art-source', 'sprites', id, 'export'))) {
    const src = `art-source/sprites/${id}/export`;
    return [
      [`${src}/${id}.png`, `public/assets/sprites/${id}.png`],
      [`${src}/${id}.json`, `public/assets/sprites/${id}.json`],
    ];
  }
  if (existsSync(join(root, 'art-source', 'tiles', id, 'export'))) {
    const src = `art-source/tiles/${id}/export`;
    return [
      [`${src}/${id}.png`, `public/assets/tiles/${id}.png`],
      [`${src}/${id}.tmj`, `public/assets/tiles/${id}.tmj`],
    ];
  }
  if (existsSync(join(root, 'art-source', 'audio', id, 'export'))) {
    return readdirSync(join(root, 'art-source', 'audio', id, 'export')).map((f) => [
      `art-source/audio/${id}/export/${f}`,
      `public/assets/audio/${f}`,
    ]);
  }
  if (id === 'ui_kit') {
    return readdirSync(join(root, 'art-source', 'ui', 'export')).map((f) => [
      `art-source/ui/export/${f}`,
      `public/assets/ui/${f}`,
    ]);
  }
  if (id === 'font_press_start_2p') {
    return [
      [
        'art-source/vendor/press-start-2p/PressStart2P-Regular.ttf',
        'public/assets/fonts/PressStart2P-Regular.ttf',
      ],
      ['art-source/vendor/press-start-2p/OFL.txt', 'public/assets/fonts/PressStart2P-OFL.txt'],
    ];
  }
  throw new Error(`asset tidak dikenal: ${id}`);
}

function currentHash(id: string): string | undefined {
  // Ikon tidak lewat QC sprite: sidik jarinya diambil langsung dari berkasnya.
  if (id === 'app_icon') {
    const hash = createHash('sha256');
    for (const [src] of APP_ICON) hash.update(readFileSync(join(root, src)));
    return hash.digest('hex').slice(0, 16);
  }
  const kind =
    ['tiles', 'audio'].find((k) => existsSync(join(root, 'art-source', k, id))) ?? 'sprites';
  const qc = join(root, 'art-source', kind, id, 'preview', 'qc.json');
  return existsSync(qc)
    ? (JSON.parse(readFileSync(qc, 'utf8')) as { hash: string }).hash
    : undefined;
}

const [cmd, ...rest] = process.argv.slice(2);
const now = new Date().toISOString();

if (cmd === 'approve') {
  const noteIdx = rest.indexOf('--note');
  const note = noteIdx >= 0 ? rest[noteIdx + 1] : undefined;
  const ids = noteIdx >= 0 ? rest.slice(0, noteIdx) : rest;
  for (const id of ids) {
    const e = status.assets[id];
    if (!e) throw new Error(`${id} belum ada di status.json`);
    if (e.status !== 'previewed' && e.status !== 'approved') {
      throw new Error(`${id} berstatus '${e.status}'; harus lolos QC dan dipratinjau dulu`);
    }
    const hash = currentHash(id) ?? e.hash;
    status.assets[id] = {
      ...e,
      status: 'approved',
      approvedAt: now,
      approvedBy: 'pengguna (chat)',
      note,
      ...(hash ? { hash } : {}),
    };
    console.log(`approved ${id}`);
  }
} else if (cmd === 'integrate') {
  for (const [id, e] of Object.entries(status.assets)) {
    if (e.status !== 'approved' && e.status !== 'integrated') continue;
    const h = currentHash(id);
    if (h && e.hash && h !== e.hash) {
      console.error(
        `LEWATI ${id}: berubah sejak disetujui (hash ${h} != ${e.hash}); jalankan QC & minta persetujuan ulang`,
      );
      continue;
    }
    for (const [src, dst] of filesFor(id)) {
      mkdirSync(dirname(join(root, dst)), { recursive: true });
      copyFileSync(join(root, src), join(root, dst));
    }
    status.assets[id] = { ...e, status: 'integrated', integratedAt: now };
    console.log(`integrated ${id} (${filesFor(id).length} file)`);
  }
} else {
  console.error('Pemakaian: integrate.ts approve <id...> [--note x] | integrate');
  process.exit(2);
}
writeFileSync(statusPath, JSON.stringify(status, null, 2) + '\n');
