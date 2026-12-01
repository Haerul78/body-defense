// Merender semua SFX & musik, menyetarakan kekerasan ke -16 LUFS, lalu encode OGG + M4A.
// Pemakaian: node tools/audio/build.ts   -> art-source/audio/<paket>/export/
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode, measure, measureSfx } from './ffmpeg.ts';
import { renderSong, SONGS } from './music.ts';
import { renderSfx, SFX_DEFS } from './sfx.ts';
import { SR, toWav } from './synth.ts';

const TARGET_LUFS = -16;
/** Puncak awal pembatas; diturunkan bila hasil encode melampaui batas true peak. */
const START_CEILING = 10 ** (-2 / 20);
/** Sedikit di bawah batas QC -1 dBTP. */
const MAX_TRUE_PEAK = -1.2;

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'bd-audio-'));

/**
 * Pembatas lembut: di bawah `knee` tidak diubah, di atasnya dilengkungkan menuju `ceiling`.
 * Diperlukan untuk bunyi perkusif yang puncaknya tinggi dibanding kekerasannya.
 */
function limit(x: number, ceiling: number): number {
  const knee = ceiling * 0.7;
  const a = Math.abs(x);
  if (a <= knee) return x;
  return Math.sign(x) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
}

/**
 * Menulis satu format dan menyetelnya berdasarkan file HASIL ENCODE: encoder lossy mengubah
 * kekerasan bunyi pendek dan bisa menaikkan puncak, jadi tiap format punya penguatan sendiri.
 */
function fit(
  id: string,
  samples: Float32Array,
  kind: 'ogg' | 'm4a',
  file: string,
  music: boolean,
): void {
  const peak = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  if (peak === 0) throw new Error(`${id}: hening total`);
  let ceiling = START_CEILING;
  let gain = (ceiling * 0.7) / peak;
  const wav = join(tmp, `${id}.wav`);
  let last = '';
  for (let i = 0; i < 24; i++) {
    writeFileSync(wav, toWav(samples.map((s) => limit(s * gain, ceiling))));
    encode(wav, file, kind);
    const m = music ? measure(file, samples.length / SR) : measureSfx(file);
    const diff = TARGET_LUFS - m.lufs;
    last = `${m.lufs} LUFS, ${m.truePeak} dBTP`;
    if (m.truePeak > MAX_TRUE_PEAK) ceiling *= 10 ** (-0.6 / 20);
    else if (Math.abs(diff) <= 0.4) return;
    // Saat pembatas bekerja, kekerasan naik lebih lambat dari penguatan.
    gain *= 10 ** ((diff * 1.2) / 20);
  }
  console.warn(`  ! ${id}.${kind} belum pas: ${last} (QC akan menilainya)`);
}

function build(pack: string, id: string, samples: Float32Array): void {
  const dir = join(root, 'art-source', 'audio', pack, 'export');
  mkdirSync(dir, { recursive: true });
  for (const kind of ['ogg', 'm4a'] as const) {
    fit(id, samples, kind, join(dir, `${id}.${kind}`), pack === 'audio_music');
  }
  console.log(`${id}  ${(samples.length / SR).toFixed(2)} s`);
}

try {
  for (const id of Object.keys(SFX_DEFS)) build('audio_sfx', id, renderSfx(id));
  for (const id of Object.keys(SONGS)) build('audio_music', id, renderSong(id));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
