// Musik chiptune World 1: komposisi orisinal yang ditulis sebagai data (akor, melodi, drum).
// Dirender menjadi loop utuh; ekor nada dan gema dibungkus ke awal sehingga tanpa sambungan.
import { mix, render, SR, type Voice } from './synth.ts';

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

export function noteHz(name: string): number {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!m || NOTE_INDEX[m[1]!] === undefined) throw new Error(`nada tidak dikenal: ${name}`);
  const midi = (Number(m[2]) + 1) * 12 + NOTE_INDEX[m[1]!]!;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Satu bar = 16 langkah. Akor: nada bas + tiga nada penyusun. */
interface Chord {
  bass: string;
  tones: [string, string, string];
}

const CHORDS: Record<string, Chord> = {
  Am: { bass: 'A2', tones: ['A3', 'C4', 'E4'] },
  F: { bass: 'F2', tones: ['A3', 'C4', 'F4'] },
  C: { bass: 'C3', tones: ['G3', 'C4', 'E4'] },
  G: { bass: 'G2', tones: ['G3', 'B3', 'D4'] },
  Dm: { bass: 'D2', tones: ['A3', 'D4', 'F4'] },
  E: { bass: 'E2', tones: ['G#3', 'B3', 'E4'] },
  Em: { bass: 'E2', tones: ['G3', 'B3', 'E4'] },
  Bb: { bass: 'Bb1', tones: ['Bb3', 'D4', 'F4'] },
  Gm: { bass: 'G2', tones: ['Bb3', 'D4', 'G4'] },
  A: { bass: 'A1', tones: ['A3', 'C#4', 'E4'] },
};

interface Section {
  chords: string[];
  /** Satu string per bar: "NADA:panjang" dalam langkah 1/16, "-" = diam. Jumlahnya 16. */
  melody?: string[];
  /** Pola 16 karakter: 'x' berbunyi, '.' diam. */
  kick?: string;
  snare?: string;
  hat?: string;
  /** Pola arpeggio: indeks nada akor (0-2, 3 = nada pertama naik satu oktaf). */
  arp?: string;
  bass: string;
}

export interface Song {
  bpm: number;
  sections: Section[];
  lead: Omit<Voice, 'freq' | 'dur'>;
  leadGain: number;
  arpGain: number;
  bassGain: number;
  drumGain: number;
}

// --- Judul: tenang dan hangat ---
const TITLE_A: Section = {
  chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'],
  arp: '0.1.2.3.2.1.0.1.',
  bass: 'x.......x.......',
  melody: [
    'E4:6 G4:2 C5:8',
    'B4:4 A4:4 E4:8',
    'F4:6 A4:2 C5:4 A4:4',
    'B4:6 D5:2 G4:8',
    'E4:6 G4:2 C5:4 E5:4',
    'D5:4 C5:4 A4:8',
    'F4:4 A4:4 D5:4 C5:4',
    'B4:8 -:8',
  ],
};
const TITLE_B: Section = {
  chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'],
  arp: '0.2.1.2.3.2.1.2.',
  bass: 'x.......x...x...',
  hat: '....x.......x...',
  melody: [
    'A4:4 C5:4 F5:8',
    'E5:4 D5:4 B4:8',
    'G4:4 B4:4 E5:4 D5:4',
    'C5:12 -:4',
    'A4:4 C5:4 F5:4 E5:4',
    'D5:4 B4:4 G4:4 B4:4',
    'C5:12 E5:4',
    'C5:8 -:8',
  ],
};

// --- World 1: bergerak, tegang ringan ---
const WORLD_A: Section = {
  chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E'],
  arp: '0120312001203123',
  bass: 'x.x.x.xxx.x.x.x.',
  kick: 'x.......x.x.....',
  snare: '....x.......x...',
  hat: 'x.x.x.x.x.x.x.x.',
};
const WORLD_A_LEAD: Section = {
  ...WORLD_A,
  melody: [
    'A4:2 C5:2 E5:4 D5:2 C5:2 B4:4',
    'A4:6 E4:2 A4:4 -:4',
    'F4:2 A4:2 C5:4 A4:2 C5:2 F5:4',
    'D5:4 B4:4 G4:4 B4:4',
    'A4:2 C5:2 E5:4 G5:2 E5:2 D5:4',
    'C5:6 B4:2 A4:4 -:4',
    'D5:4 F5:4 E5:2 D5:2 C5:4',
    'B4:8 G#4:4 -:4',
  ],
};
const WORLD_B: Section = {
  chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'E', 'E'],
  arp: '0.1.2.3.0.1.2.3.',
  bass: 'x..x..x.x..x..x.',
  kick: 'x...x...x...x...',
  snare: '....x.......x..x',
  hat: '..x...x...x...x.',
  melody: [
    'C5:8 F5:8',
    'D5:8 G5:8',
    'E5:4 D5:4 B4:8',
    'C5:4 E5:4 A4:8',
    'C5:6 D5:2 F5:8',
    'D5:6 E5:2 G5:8',
    'G#4:4 B4:4 E5:4 D5:4',
    'B4:4 G#4:4 E4:8',
  ],
};

// --- Boss: cepat dan mendesak ---
const BOSS_A: Section = {
  chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A'],
  arp: '0303121203031212',
  bass: 'xx.xxx.xxx.xxx.x',
  kick: 'x..x..x.x..x..x.',
  snare: '....x.......x...',
  hat: 'xxxxxxxxxxxxxxxx',
};
const BOSS_A_LEAD: Section = {
  ...BOSS_A,
  melody: [
    'D5:3 D5:3 F5:2 E5:4 D5:4',
    'A4:6 -:2 A4:2 C5:2 D5:4',
    'Bb4:3 D5:3 F5:2 G5:4 F5:4',
    'E5:4 C5:4 G4:4 C5:4',
    'D5:3 D5:3 F5:2 A5:4 G5:4',
    'F5:6 E5:2 D5:4 -:4',
    'G4:4 Bb4:4 D5:4 G5:4',
    'E5:8 C#5:4 A4:4',
  ],
};
const BOSS_B: Section = {
  chords: ['Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'],
  arp: '0123012301230123',
  bass: 'x.xxx.xxx.xxx.xx',
  kick: 'x.x...x.x.x...x.',
  snare: '....x.......x.xx',
  hat: 'x.x.x.x.x.x.x.x.',
  melody: [
    'D5:8 G5:8',
    'Bb5:4 A5:4 G5:8',
    'A5:8 F5:8',
    'D5:12 -:4',
    'F5:4 D5:4 Bb4:4 D5:4',
    'G5:4 E5:4 C5:4 E5:4',
    'A5:6 G5:2 E5:4 C#5:4',
    'A4:8 -:8',
  ],
};

export const SONGS: Record<string, Song> = {
  // 24 bar @ 90 bpm = 64 detik
  music_title: {
    bpm: 90,
    sections: [TITLE_A, TITLE_B, TITLE_A],
    lead: {
      wave: 'triangle',
      attack: 0.02,
      decay: 0.9,
      release: 0.12,
      vibrato: 0.15,
      vibratoHz: 5,
    },
    leadGain: 0.5,
    arpGain: 0.16,
    bassGain: 0.34,
    drumGain: 0.35,
  },
  // 32 bar @ 112 bpm = 68,6 detik
  music_world1: {
    bpm: 112,
    sections: [WORLD_A, WORLD_A_LEAD, WORLD_B, WORLD_A_LEAD],
    lead: { wave: 'pulse25', attack: 0.008, decay: 0.55, release: 0.05, lowpass: 3600 },
    leadGain: 0.26,
    arpGain: 0.1,
    bassGain: 0.34,
    drumGain: 0.55,
  },
  // 40 bar @ 140 bpm = 68,6 detik
  music_boss: {
    bpm: 140,
    sections: [BOSS_A, BOSS_A_LEAD, BOSS_B, BOSS_A_LEAD, BOSS_B],
    lead: { wave: 'square', attack: 0.005, decay: 0.45, release: 0.04, lowpass: 3000 },
    leadGain: 0.22,
    arpGain: 0.11,
    bassGain: 0.36,
    drumGain: 0.65,
  },
};

const BARS_PER_SECTION = 8;
const STEPS = 16;

export function parseBar(bar: string): { at: number; len: number; note: string | null }[] {
  let at = 0;
  const out = bar
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [name, len] = token.split(':');
      const item = { at, len: Number(len), note: name === '-' ? null : name! };
      if (!Number.isInteger(item.len) || item.len <= 0) throw new Error(`panjang salah: ${token}`);
      at += item.len;
      return item;
    });
  if (at !== STEPS) throw new Error(`bar harus ${STEPS} langkah, dapat ${at}: "${bar}"`);
  return out;
}

export function songSeconds(song: Song): number {
  return (song.sections.length * BARS_PER_SECTION * 4 * 60) / song.bpm;
}

export function renderSong(id: string): Float32Array {
  const song = SONGS[id];
  if (!song) throw new Error(`lagu tidak dikenal: ${id}`);
  const step = 60 / song.bpm / 4;
  const total = Math.round(songSeconds(song) * SR);
  const dry = new Float32Array(total);
  const leadBus = new Float32Array(total);
  const put = (bus: Float32Array, atStep: number, voice: Voice, gain: number): void =>
    mix(bus, render(voice), Math.round(atStep * step * SR), gain, true);

  const kick = render({ wave: 'sine', freq: 140, freqEnd: 42, dur: 0.14, decay: 0.07 });
  const snare = render({
    wave: 'noise',
    freq: 11000,
    dur: 0.13,
    decay: 0.05,
    highpass: 900,
    lowpass: 7000,
  });
  const hat = render({ wave: 'noise', freq: 22000, dur: 0.035, decay: 0.012, highpass: 6000 });

  song.sections.forEach((section, si) => {
    if (section.chords.length !== BARS_PER_SECTION) throw new Error(`${id}: bagian harus 8 bar`);
    section.chords.forEach((chordName, bar) => {
      const chord = CHORDS[chordName];
      if (!chord) throw new Error(`akor tidak dikenal: ${chordName}`);
      const start = (si * BARS_PER_SECTION + bar) * STEPS;
      const tones = [...chord.tones.map(noteHz), noteHz(chord.tones[0]) * 2];
      for (let s = 0; s < STEPS; s++) {
        if (section.bass[s] === 'x') {
          put(
            dry,
            start + s,
            {
              wave: 'triangle',
              freq: noteHz(chord.bass),
              dur: step * 1.8,
              decay: 0.28,
              release: 0.03,
            },
            song.bassGain,
          );
        }
        const a = section.arp?.[s];
        if (a !== undefined && a !== '.') {
          put(
            dry,
            start + s,
            {
              wave: 'square',
              freq: tones[Number(a)]!,
              dur: step * 0.9,
              decay: 0.07,
              lowpass: 2600,
            },
            song.arpGain,
          );
        }
        const at = Math.round((start + s) * step * SR);
        if (section.kick?.[s] === 'x') mix(dry, kick, at, song.drumGain * 0.9, true);
        if (section.snare?.[s] === 'x') mix(dry, snare, at, song.drumGain * 0.5, true);
        if (section.hat?.[s] === 'x') mix(dry, hat, at, song.drumGain * 0.22, true);
      }
      const melody = section.melody?.[bar];
      if (melody) {
        for (const n of parseBar(melody)) {
          if (!n.note) continue;
          put(
            leadBus,
            start + n.at,
            { ...song.lead, freq: noteHz(n.note), dur: n.len * step },
            song.leadGain,
          );
        }
      }
    });
  });

  // Gema 3/16 pada melodi; indeksnya melingkar sehingga ikut menyambung saat loop.
  const delay = Math.round(3 * step * SR);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    out[i] =
      dry[i]! +
      leadBus[i]! +
      0.28 * leadBus[(i - delay + total) % total]! +
      0.1 * leadBus[(i - 2 * delay + total * 2) % total]!;
  }
  return out;
}
