// Definisi SFX World 1. Tiap bunyi dibuat dari beberapa lapis suara synth.
// Karakternya: lucu-organik (luncuran nada, "blub", denting pendek), bukan suara senjata sungguhan.
import { layer, type Voice } from './synth.ts';

type Parts = [number, Voice][];

/** Deretan nada pendek (jingle). `notes` = frekuensi Hz; tiap nada `step` detik. */
function jingle(notes: number[], step: number, base: Omit<Voice, 'freq' | 'dur'>): Parts {
  return notes.map((freq, i) => [
    i * step,
    { ...base, freq, dur: i === notes.length - 1 ? step * 3 : step * 1.4 },
  ]);
}

export const SFX_DEFS: Record<string, Parts> = {
  // --- Pemain ---
  sfx_shoot: [
    [0, { wave: 'pulse25', freq: 880, freqEnd: 330, dur: 0.07, decay: 0.035, lowpass: 5000 }],
    [0, { wave: 'noise', freq: 9000, dur: 0.02, decay: 0.008, gain: 0.25, highpass: 1500 }],
  ],
  sfx_dash: [
    [
      0,
      {
        wave: 'noise',
        freq: 14000,
        dur: 0.18,
        attack: 0.02,
        decay: 0.07,
        lowpass: 900,
        lowpassEnd: 6000,
      },
    ],
    [0, { wave: 'sine', freq: 220, freqEnd: 640, dur: 0.14, attack: 0.01, decay: 0.07, gain: 0.5 }],
  ],
  sfx_player_hurt: [
    [
      0,
      {
        wave: 'square',
        freq: 330,
        freqEnd: 90,
        dur: 0.28,
        decay: 0.14,
        vibrato: 1.2,
        vibratoHz: 28,
        lowpass: 2600,
      },
    ],
    [0, { wave: 'noise', freq: 3000, dur: 0.12, decay: 0.05, gain: 0.5, lowpass: 2200 }],
  ],
  sfx_shield_break: [
    [0, { wave: 'triangle', freq: 1250, freqEnd: 520, dur: 0.22, decay: 0.09 }],
    [0.015, { wave: 'noise', freq: 20000, dur: 0.16, decay: 0.05, gain: 0.55, highpass: 3500 }],
  ],
  sfx_pickup_heal: jingle([523, 659, 784, 1047], 0.055, { wave: 'triangle', decay: 0.11 }),
  sfx_pickup_shield: jingle([392, 587, 784], 0.065, { wave: 'pulse25', decay: 0.1, lowpass: 3800 }),

  // --- Musuh ---
  sfx_hit: [
    [0, { wave: 'sine', freq: 320, freqEnd: 150, dur: 0.06, decay: 0.03 }],
    [0, { wave: 'noise', freq: 6000, dur: 0.025, decay: 0.01, gain: 0.35, lowpass: 3500 }],
  ],
  sfx_die_bacil: [
    [
      0,
      { wave: 'sine', freq: 260, freqEnd: 90, dur: 0.17, decay: 0.08, vibrato: 3, vibratoHz: 22 },
    ],
    [0.01, { wave: 'noise', freq: 2500, dur: 0.09, decay: 0.035, gain: 0.5, lowpass: 1800 }],
  ],
  sfx_die_coccus: [
    [0, { wave: 'sine', freq: 520, freqEnd: 980, dur: 0.06, decay: 0.035 }],
    [0.045, { wave: 'noise', freq: 8000, dur: 0.045, decay: 0.018, gain: 0.45, lowpass: 5000 }],
  ],
  sfx_die_influenza: [
    [
      0,
      {
        wave: 'saw',
        freq: 620,
        freqEnd: 110,
        dur: 0.26,
        decay: 0.12,
        vibrato: 2,
        vibratoHz: 35,
        lowpass: 3200,
      },
    ],
    [0.02, { wave: 'noise', freq: 5000, dur: 0.18, decay: 0.06, gain: 0.5, lowpass: 3000 }],
  ],
  sfx_enemy_shoot: [
    [
      0,
      {
        wave: 'triangle',
        freq: 420,
        freqEnd: 210,
        dur: 0.11,
        decay: 0.06,
        vibrato: 2,
        vibratoHz: 40,
      },
    ],
  ],

  // --- Boss ---
  // Tiga telegraf sengaja berbeda bentuk agar serangan bisa dikenali lewat telinga.
  sfx_boss_tele_ring: [
    [
      0,
      {
        wave: 'pulse25',
        freq: 300,
        freqEnd: 900,
        dur: 0.5,
        attack: 0.06,
        release: 0.05,
        vibrato: 0.6,
        vibratoHz: 18,
        lowpass: 3000,
      },
    ],
  ],
  sfx_boss_tele_dash: [
    [0, { wave: 'square', freq: 196, dur: 0.13, decay: 0.2, lowpass: 2400 }],
    [0.18, { wave: 'square', freq: 196, dur: 0.13, decay: 0.2, lowpass: 2400 }],
    [0.36, { wave: 'square', freq: 294, dur: 0.16, decay: 0.2, lowpass: 2800 }],
  ],
  sfx_boss_tele_summon: [
    [
      0,
      {
        wave: 'sine',
        freq: 180,
        freqEnd: 260,
        dur: 0.18,
        attack: 0.03,
        decay: 0.12,
        vibrato: 4,
        vibratoHz: 14,
      },
    ],
    [
      0.16,
      {
        wave: 'sine',
        freq: 240,
        freqEnd: 360,
        dur: 0.18,
        attack: 0.03,
        decay: 0.12,
        vibrato: 4,
        vibratoHz: 16,
      },
    ],
    [
      0.32,
      {
        wave: 'sine',
        freq: 320,
        freqEnd: 480,
        dur: 0.2,
        attack: 0.03,
        decay: 0.12,
        vibrato: 4,
        vibratoHz: 18,
      },
    ],
  ],
  sfx_boss_ring: [
    [0, { wave: 'saw', freq: 240, freqEnd: 70, dur: 0.3, decay: 0.13, lowpass: 2200 }],
    [
      0,
      {
        wave: 'noise',
        freq: 4000,
        dur: 0.2,
        decay: 0.07,
        gain: 0.6,
        lowpass: 2800,
        lowpassEnd: 500,
      },
    ],
  ],
  sfx_boss_dash: [
    [
      0,
      {
        wave: 'noise',
        freq: 12000,
        dur: 0.42,
        attack: 0.03,
        decay: 0.18,
        lowpass: 3200,
        lowpassEnd: 350,
      },
    ],
    [
      0,
      { wave: 'square', freq: 110, freqEnd: 55, dur: 0.35, decay: 0.2, gain: 0.55, lowpass: 900 },
    ],
  ],
  sfx_boss_hit: [
    [0, { wave: 'square', freq: 170, freqEnd: 105, dur: 0.07, decay: 0.035, lowpass: 1700 }],
    [0, { wave: 'noise', freq: 4500, dur: 0.03, decay: 0.012, gain: 0.4, lowpass: 2600 }],
  ],
  sfx_boss_phase: [
    [
      0,
      {
        wave: 'saw',
        freq: 90,
        freqEnd: 430,
        dur: 0.55,
        attack: 0.05,
        decay: 0.5,
        vibrato: 1.5,
        vibratoHz: 24,
        lowpass: 600,
        lowpassEnd: 3600,
      },
    ],
    [
      0.42,
      {
        wave: 'noise',
        freq: 7000,
        dur: 0.38,
        decay: 0.12,
        gain: 0.7,
        lowpass: 4200,
        lowpassEnd: 600,
      },
    ],
  ],
  sfx_boss_death: [
    [
      0,
      {
        wave: 'saw',
        freq: 360,
        freqEnd: 38,
        dur: 1.1,
        decay: 0.55,
        vibrato: 3,
        vibratoHz: 17,
        lowpass: 2600,
        lowpassEnd: 300,
      },
    ],
    [
      0,
      {
        wave: 'noise',
        freq: 9000,
        dur: 0.35,
        decay: 0.12,
        gain: 0.7,
        lowpass: 5000,
        lowpassEnd: 900,
      },
    ],
    [
      0.3,
      {
        wave: 'noise',
        freq: 5000,
        dur: 0.4,
        decay: 0.14,
        gain: 0.55,
        lowpass: 3000,
        lowpassEnd: 500,
        seed: 7,
      },
    ],
    [
      0.68,
      {
        wave: 'noise',
        freq: 2600,
        dur: 0.55,
        decay: 0.2,
        gain: 0.65,
        lowpass: 1800,
        lowpassEnd: 200,
        seed: 11,
      },
    ],
  ],

  // --- Alur & UI ---
  sfx_wave_start: jingle([330, 440, 554], 0.085, { wave: 'pulse25', decay: 0.13, lowpass: 3200 }),
  sfx_current_warning: [
    [0, { wave: 'triangle', freq: 466, dur: 0.16, attack: 0.01, decay: 0.16 }],
    [0.22, { wave: 'triangle', freq: 466, dur: 0.16, attack: 0.01, decay: 0.16 }],
    [
      0,
      {
        wave: 'noise',
        freq: 10000,
        dur: 0.75,
        attack: 0.4,
        decay: 0.3,
        gain: 0.3,
        lowpass: 400,
        lowpassEnd: 2400,
      },
    ],
  ],
  sfx_upgrade_open: jingle([392, 523, 659, 784], 0.07, { wave: 'triangle', decay: 0.18 }),
  sfx_upgrade_pick: jingle([659, 880, 1319], 0.06, { wave: 'pulse25', decay: 0.14, lowpass: 4200 }),
  sfx_ui_click: [
    [0, { wave: 'square', freq: 740, freqEnd: 988, dur: 0.045, decay: 0.03, lowpass: 3500 }],
  ],
  sfx_win: [
    ...jingle([523, 659, 784, 1047, 784, 1047], 0.13, {
      wave: 'pulse25',
      decay: 0.3,
      lowpass: 4000,
    }),
    ...jingle([262, 330, 392, 523], 0.26, { wave: 'triangle', decay: 0.45, gain: 0.8 }),
  ],
  sfx_lose: [
    ...jingle([392, 370, 311, 262], 0.22, {
      wave: 'triangle',
      decay: 0.4,
      vibrato: 0.25,
      vibratoHz: 6,
    }),
    [
      0.66,
      { wave: 'square', freq: 131, freqEnd: 98, dur: 0.7, decay: 0.4, gain: 0.35, lowpass: 900 },
    ],
  ],
};

export function renderSfx(id: string): Float32Array {
  const parts = SFX_DEFS[id];
  if (!parts) throw new Error(`SFX tidak dikenal: ${id}`);
  return layer(parts);
}
