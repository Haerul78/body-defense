// Pembungkus ffmpeg (sudah terpasang; dicek `npm run doctor`): ukur, decode, dan encode.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SR, toWav } from './synth.ts';

function run(args: string[]): { stdout: Buffer; stderr: string } {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], {
    maxBuffer: 256 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`ffmpeg gagal: ${r.stderr?.toString() ?? r.error?.message}`);
  return { stdout: r.stdout, stderr: r.stderr.toString() };
}

export interface Loudness {
  /** Integrated loudness (LUFS). */
  lufs: number;
  /** True peak (dBTP). */
  truePeak: number;
}

/** Standar LUFS butuh blok 400 ms; bunyi pendek diulang sampai minimal sepanjang ini. */
export const MIN_MEASURE_S = 3;

export function measure(file: string, seconds: number): Loudness {
  const loops = seconds >= MIN_MEASURE_S ? 0 : Math.ceil(MIN_MEASURE_S / seconds);
  const { stderr } = run([
    '-stream_loop',
    String(loops),
    '-i',
    file,
    '-af',
    'ebur128=peak=true',
    '-f',
    'null',
    '-',
  ]);
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  const lufs = /I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1];
  const peak = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1];
  if (lufs === undefined || peak === undefined) {
    throw new Error(`hasil ebur128 tidak terbaca untuk ${file}`);
  }
  return { lufs: Number(lufs), truePeak: peak === '-inf' ? -Infinity : Number(peak) };
}

/** Ambang "ada bunyi": -50 dBFS. */
export const AUDIBLE = 10 ** (-50 / 20);

/**
 * Kekerasan bagian yang berbunyi dari sebuah SFX: keheningan di kedua ujung (termasuk bantalan
 * yang ditambahkan encoder AAC) dibuang dulu, karena ikut terhitung saat bunyi pendek diulang.
 * True peak tetap diukur pada file utuh.
 */
export function measureSfx(file: string): Loudness {
  const pcm = decode(file);
  const first = pcm.findIndex((v) => Math.abs(v) > AUDIBLE);
  let last = pcm.length - 1;
  while (last > first && Math.abs(pcm[last]!) <= AUDIBLE) last--;
  if (first < 0) throw new Error(`${file}: hening total`);
  const dir = mkdtempSync(join(tmpdir(), 'bd-measure-'));
  try {
    const wav = join(dir, 'sounding.wav');
    writeFileSync(wav, toWav(pcm.subarray(first, last + 1)));
    return {
      lufs: measure(wav, (last + 1 - first) / SR).lufs,
      truePeak: measure(file, pcm.length / SR).truePeak,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Decode ke PCM float mono 44,1 kHz. */
export function decode(file: string): Float32Array {
  const { stdout } = run(['-i', file, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-']);
  const copy = Uint8Array.from(stdout);
  return new Float32Array(copy.buffer, 0, Math.floor(copy.byteLength / 4));
}

/** `bitexact` membuat hasil encode bisa diulang persis (hash tetap). */
export function encode(wav: string, out: string, kind: 'ogg' | 'm4a'): void {
  const codec =
    kind === 'ogg' ? ['-c:a', 'libvorbis', '-q:a', '3'] : ['-c:a', 'aac', '-b:a', '96k'];
  run([
    '-y',
    '-i',
    wav,
    '-ac',
    '1',
    ...codec,
    '-map_metadata',
    '-1',
    '-fflags',
    '+bitexact',
    '-flags:a',
    '+bitexact',
    out,
  ]);
}
