// QC audio (addendum A.4: QA1 SFX, QA2 musik). Yang diukur adalah file hasil encode yang
// benar-benar dipakai game. Hasil: konsol + art-source/audio/<paket>/preview/qc.json + status.json.
// Pemakaian: node tools/qc/audio-qc.ts
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUDIBLE, decode, measure, measureSfx } from '../audio/ffmpeg.ts';
import { SONGS, songSeconds } from '../audio/music.ts';
import { SFX_DEFS } from '../audio/sfx.ts';
import { SR } from '../audio/synth.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const LIMITS = {
  lufs: -16,
  lufsTolerance: 1,
  truePeak: -1,
  /** Di atas ambang ini sampel dianggap terpotong. */
  clip: 0.999,
  leadingSilenceMs: 20,
  musicSeconds: [60, 180],
  sfxKB: 60,
  musicKB: 1024,
} as const;

type Level = 'ERROR' | 'WARN' | 'PASS';
interface Check {
  file: string;
  gate: 'QA1' | 'QA2' | 'Q14' | 'Q15';
  name: string;
  level: Level;
  detail: string;
}

/**
 * Selisih sambungan akhir -> awal dibanding selisih antar sampel berurutan di seluruh lagu.
 * Klik terdengar bila lompatan di sambungan jauh melebihi lompatan yang biasa terjadi.
 */
function seam(pcm: Float32Array): { jump: number; usual: number } {
  const diffs = new Float32Array(pcm.length - 1);
  for (let i = 0; i < diffs.length; i++) diffs[i] = Math.abs(pcm[i + 1]! - pcm[i]!);
  diffs.sort();
  return {
    jump: Math.abs(pcm[0]! - pcm[pcm.length - 1]!),
    usual: diffs[Math.floor(diffs.length * 0.999)]!,
  };
}

function qcPack(
  pack: 'audio_sfx' | 'audio_music',
  ids: string[],
): { checks: Check[]; hash: string } {
  const dir = join(root, 'art-source', 'audio', pack, 'export');
  const checks: Check[] = [];
  const hash = createHash('sha256');
  const music = pack === 'audio_music';
  const gate = music ? 'QA2' : 'QA1';

  for (const id of ids) {
    for (const kind of ['ogg', 'm4a'] as const) {
      const file = `${id}.${kind}`;
      const add = (
        g: Check['gate'],
        name: string,
        ok: boolean,
        detail: string,
        level: Level = 'ERROR',
      ) => checks.push({ file, gate: g, name, level: ok ? 'PASS' : level, detail });
      const path = join(dir, file);
      if (!existsSync(path)) {
        add(gate, 'Format OGG + M4A tersedia', false, 'file tidak ada');
        continue;
      }
      hash.update(readFileSync(path));
      const pcm = decode(path);
      const seconds = pcm.length / SR;
      const loud = music ? measure(path, seconds) : measureSfx(path);
      add(
        gate,
        'Kekerasan -16 LUFS ±1',
        Math.abs(loud.lufs - LIMITS.lufs) <= LIMITS.lufsTolerance,
        `${loud.lufs} LUFS`,
      );
      add(gate, 'True peak <= -1 dBTP', loud.truePeak <= LIMITS.truePeak, `${loud.truePeak} dBTP`);
      const clipped = pcm.reduce((n, s) => n + (Math.abs(s) >= LIMITS.clip ? 1 : 0), 0);
      add(gate, 'Tanpa clipping', clipped === 0, `${clipped} sampel`);

      if (music) {
        const [min, max] = LIMITS.musicSeconds;
        add(gate, 'Panjang 60-180 s', seconds >= min && seconds <= max, `${seconds.toFixed(2)} s`);
        const extra = pcm.length - Math.round(songSeconds(SONGS[id]!) * SR);
        // AAC menambah bantalan encoder; browser utama memakai OGG yang akurat per sampel.
        const strict: Level = kind === 'ogg' ? 'ERROR' : 'WARN';
        add(gate, 'Panjang loop tepat', Math.abs(extra) <= 1, `selisih ${extra} sampel`, strict);
        const s = seam(pcm);
        add(
          gate,
          'Sambungan loop tanpa klik',
          s.jump <= s.usual,
          `lompatan ${s.jump.toFixed(4)} (biasa <= ${s.usual.toFixed(4)})`,
          strict,
        );
      } else {
        const first = pcm.findIndex((v) => Math.abs(v) > AUDIBLE);
        const ms = first < 0 ? Infinity : (first / SR) * 1000;
        add(gate, 'Hening awal <= 20 ms', ms <= LIMITS.leadingSilenceMs, `${ms.toFixed(1)} ms`);
      }

      const kb = statSync(path).size / 1024;
      const budget = music ? LIMITS.musicKB : LIMITS.sfxKB;
      add(
        'Q14',
        'Nama & ukuran file',
        /^[a-z0-9_]+$/.test(id) && kb <= budget,
        `${kb.toFixed(1)} KB (budget ${budget} KB)`,
      );
    }
  }

  const stray = readdirSync(dir).filter((f) => !ids.includes(f.replace(/\.(ogg|m4a)$/, '')));
  checks.push({
    file: pack,
    gate: 'Q14',
    name: 'Tidak ada file di luar daftar',
    level: stray.length ? 'ERROR' : 'PASS',
    detail: stray.join(', ') || '-',
  });
  const ledger = JSON.parse(readFileSync(join(root, 'docs', 'assets', 'ledger.json'), 'utf8')) as {
    assets: { id: string }[];
  };
  checks.push({
    file: pack,
    gate: 'Q15',
    name: 'Tercatat di ledger lisensi',
    level: ledger.assets.some((a) => a.id === pack) ? 'PASS' : 'ERROR',
    detail: 'docs/assets/ledger.json',
  });
  return { checks, hash: hash.digest('hex').slice(0, 16) };
}

const statusPath = join(root, 'docs', 'assets', 'status.json');
const status = JSON.parse(readFileSync(statusPath, 'utf8')) as {
  assets: Record<string, Record<string, unknown>>;
};
let anyError = false;
for (const [pack, ids] of [
  ['audio_sfx', Object.keys(SFX_DEFS)],
  ['audio_music', Object.keys(SONGS)],
] as const) {
  const { checks, hash } = qcPack(pack, ids);
  const errors = checks.filter((c) => c.level === 'ERROR').length;
  const warnings = checks.filter((c) => c.level === 'WARN').length;
  anyError ||= errors > 0;
  console.log(`\n== ${pack}  (${checks.length} cek: ${errors} ERROR, ${warnings} WARN)`);
  for (const c of checks) {
    if (c.level !== 'PASS')
      console.log(`${c.level.padEnd(5)} ${c.gate} ${c.file.padEnd(26)} ${c.name}: ${c.detail}`);
  }
  const out = join(root, 'art-source', 'audio', pack, 'preview');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'qc.json'), JSON.stringify({ id: pack, hash, checks }, null, 2) + '\n');

  const prev = status.assets[pack] ?? {};
  const wasApproved = prev.status === 'approved' || prev.status === 'integrated';
  const sameHash = prev.hash === hash;
  const qcAt = new Date().toISOString();
  // File yang tidak berubah mempertahankan tahapnya (sudah dipratinjau atau disetujui).
  if ((wasApproved || prev.status === 'previewed') && sameHash && !errors) {
    status.assets[pack] = { ...prev, qcAt };
  } else {
    status.assets[pack] = { status: errors ? 'edited' : 'validated', hash, qcAt, errors, warnings };
    if (wasApproved) console.log('  ! berubah sejak disetujui -> perlu persetujuan ulang');
  }
}
writeFileSync(statusPath, JSON.stringify(status, null, 2) + '\n');
process.exit(anyError ? 1 : 0);
