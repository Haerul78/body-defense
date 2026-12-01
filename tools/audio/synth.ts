// Synth chiptune kecil untuk SFX & musik prosedural (karya orisinal, tanpa sampel luar).
// Deterministik: sumber acak selalu berseed sehingga hasil render bisa diulang persis.
import { mulberry32 } from '../../src/core/rng.ts';

export const SR = 44100;

export type Wave = 'square' | 'pulse25' | 'triangle' | 'saw' | 'sine' | 'noise';

export interface Voice {
  wave: Wave;
  /** Lama bunyi (detik). */
  dur: number;
  /** Frekuensi awal (Hz). Untuk noise: laju sample-and-hold (makin rendah makin "kasar"). */
  freq: number;
  /** Frekuensi akhir; meluncur eksponensial sepanjang bunyi. */
  freqEnd?: number;
  gain?: number;
  attack?: number;
  /** Konstanta peluruhan eksponensial (detik); tanpa ini volume ditahan. */
  decay?: number;
  release?: number;
  /** Langkah arpeggio dalam semitone, berganti tiap `arpStep` detik (ditahan di akhir). */
  arp?: number[];
  arpStep?: number;
  vibratoHz?: number;
  /** Kedalaman vibrato dalam semitone. */
  vibrato?: number;
  /** Low-pass satu kutub; bila `lowpassEnd` ada, cutoff meluncur. */
  lowpass?: number;
  lowpassEnd?: number;
  highpass?: number;
  seed?: number;
}

/** Koreksi PolyBLEP pada tepi gelombang kotak/gergaji agar aliasing tidak menusuk telinga. */
function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

function oscillator(wave: Exclude<Wave, 'noise'>, phase: number, dt: number): number {
  if (wave === 'sine') return Math.sin(phase * Math.PI * 2);
  if (wave === 'triangle') return 1 - 4 * Math.abs(phase - 0.5);
  if (wave === 'saw') return 2 * phase - 1 - polyBlep(phase, dt);
  const duty = wave === 'pulse25' ? 0.25 : 0.5;
  const naive = phase < duty ? 1 : -1;
  // Dikurangi rata-ratanya agar gelombang 25% tidak membawa DC.
  return naive + polyBlep(phase, dt) - polyBlep((phase + 1 - duty) % 1, dt) - (2 * duty - 1);
}

export function render(v: Voice): Float32Array {
  const n = Math.max(1, Math.round(v.dur * SR));
  const out = new Float32Array(n);
  const rng = mulberry32(v.seed ?? 1);
  const attack = v.attack ?? 0.002;
  const release = Math.min(v.release ?? 0.01, v.dur);
  const end = v.freqEnd ?? v.freq;
  let phase = 0;
  let held = rng() * 2 - 1;
  let low = 0;
  let highIn = 0;
  let highOut = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const k = i / n;
    let f = v.freq * (end / v.freq) ** k;
    if (v.arp && v.arp.length > 0) {
      const step = Math.min(v.arp.length - 1, Math.floor(t / (v.arpStep ?? 0.05)));
      f *= 2 ** (v.arp[step]! / 12);
    }
    if (v.vibrato) f *= 2 ** ((v.vibrato * Math.sin(2 * Math.PI * (v.vibratoHz ?? 6) * t)) / 12);
    const dt = f / SR;
    let s: number;
    if (v.wave === 'noise') {
      phase += dt;
      if (phase >= 1) {
        phase %= 1;
        held = rng() * 2 - 1;
      }
      s = held;
    } else {
      s = oscillator(v.wave, phase, dt);
      phase = (phase + dt) % 1;
    }
    if (v.lowpass) {
      const cutoff = v.lowpass * ((v.lowpassEnd ?? v.lowpass) / v.lowpass) ** k;
      low += (s - low) * (1 - Math.exp((-2 * Math.PI * cutoff) / SR));
      s = low;
    }
    if (v.highpass) {
      const a = Math.exp((-2 * Math.PI * v.highpass) / SR);
      highOut = a * (highOut + s - highIn);
      highIn = s;
      s = highOut;
    }
    let env = Math.min(1, t / attack);
    if (v.decay) env *= Math.exp(-Math.max(0, t - attack) / v.decay);
    const left = (n - i) / SR;
    if (left < release) env *= left / release;
    out[i] = s * env * (v.gain ?? 1);
  }
  return out;
}

/**
 * Menambahkan `src` ke `dst` mulai sampel `at`. Dengan `wrap`, ekor yang melewati ujung
 * dilanjutkan di awal buffer sehingga musik bisa diulang tanpa sambungan.
 */
export function mix(
  dst: Float32Array,
  src: Float32Array,
  at: number,
  gain = 1,
  wrap = false,
): void {
  for (let i = 0; i < src.length; i++) {
    let j = at + i;
    if (j >= dst.length) {
      if (!wrap) return;
      j %= dst.length;
    }
    dst[j] = dst[j]! + src[i]! * gain;
  }
}

/** Menyusun beberapa suara pada waktu (detik) tertentu menjadi satu bunyi. */
export function layer(parts: [atSeconds: number, voice: Voice][]): Float32Array {
  const total = Math.max(...parts.map(([at, v]) => at + v.dur));
  const out = new Float32Array(Math.ceil(total * SR));
  for (const [at, v] of parts) mix(out, render(v), Math.round(at * SR));
  return out;
}

/** WAV PCM 16-bit mono. */
export function toWav(samples: Float32Array): Buffer {
  const data = samples.length * 2;
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + data, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(data, 40);
  for (let i = 0; i < samples.length; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), 44 + i * 2);
  }
  return b;
}
