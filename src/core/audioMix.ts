import type { BossAttack, EnemyKind } from './data/schema';
/**
 * Daftar bunyi & aturan pencampurannya — logika murni (tanpa Phaser).
 * Semua file disetarakan ke -16 LUFS (QA1/QA2); keras-pelannya di dalam game diatur di sini.
 */

export interface SfxMix {
  /** Volume relatif 0..1, dikalikan volume SFX dari Pengaturan. */
  volume: number;
  /** Jarak minimum antar pemutaran bunyi yang sama (mencegah "tembok suara"). */
  minGapMs?: number;
  maxInstances?: number;
  /** Variasi pitch acak dalam cent (±); 0 untuk jingle dan telegraf. */
  detune?: number;
}

export const SFX = {
  sfx_shoot: { volume: 0.2, minGapMs: 60, maxInstances: 3, detune: 60 },
  sfx_dash: { volume: 0.4, detune: 40 },
  sfx_player_hurt: { volume: 0.85 },
  sfx_shield_break: { volume: 0.7 },
  sfx_pickup_heal: { volume: 0.6 },
  sfx_pickup_shield: { volume: 0.6 },
  sfx_hit: { volume: 0.3, minGapMs: 50, maxInstances: 3, detune: 90 },
  sfx_die_bacil: { volume: 0.5, minGapMs: 40, maxInstances: 3, detune: 90 },
  sfx_die_coccus: { volume: 0.4, minGapMs: 40, maxInstances: 3, detune: 120 },
  sfx_die_influenza: { volume: 0.55, minGapMs: 40, maxInstances: 3, detune: 60 },
  sfx_enemy_shoot: { volume: 0.3, minGapMs: 90, maxInstances: 2, detune: 60 },
  sfx_boss_tele_ring: { volume: 0.65 },
  sfx_boss_tele_dash: { volume: 0.65 },
  sfx_boss_tele_summon: { volume: 0.65 },
  sfx_boss_ring: { volume: 0.55 },
  sfx_boss_dash: { volume: 0.65 },
  sfx_boss_hit: { volume: 0.35, minGapMs: 80, maxInstances: 2, detune: 50 },
  sfx_boss_phase: { volume: 0.8 },
  sfx_boss_death: { volume: 0.9 },
  sfx_wave_start: { volume: 0.5 },
  sfx_current_warning: { volume: 0.6 },
  sfx_upgrade_open: { volume: 0.6 },
  sfx_upgrade_pick: { volume: 0.6 },
  sfx_ui_click: { volume: 0.4, minGapMs: 40 },
  sfx_win: { volume: 0.8 },
  sfx_lose: { volume: 0.8 },
} as const satisfies Record<string, SfxMix>;

export type SfxKey = keyof typeof SFX;

export const MUSIC_KEYS = ['music_title', 'music_world1', 'music_boss'] as const;
export type MusicKey = (typeof MUSIC_KEYS)[number];

/** Musik di bawah SFX agar telegraf dan tanda bahaya tetap terdengar. */
export const MUSIC_VOLUME = 0.45;

/** Menahan pemutaran ulang bunyi yang sama sebelum `minGapMs` lewat. */
export class SfxThrottle {
  private readonly last = new Map<string, number>();

  tryPlay(key: string, nowMs: number, minGapMs = 0): boolean {
    const previous = this.last.get(key);
    if (previous !== undefined && nowMs - previous < minGapMs) return false;
    this.last.set(key, nowMs);
    return true;
  }
}

/** Pan stereo dari posisi X di arena; dibatasi agar tidak pernah hanya di satu telinga. */
export function panFor(x: number, width: number): number {
  const centered = (x / width) * 2 - 1;
  return Math.max(-1, Math.min(1, centered)) * 0.6;
}

/** Bunyi mati tiap musuh; musuh World 2 meminjam bunyi yang ada (belum ada bunyi khusus). */
export const ENEMY_DIE_SFX: Record<EnemyKind, SfxKey> = {
  bacil: 'sfx_die_bacil',
  coccus: 'sfx_die_coccus',
  influenza: 'sfx_die_influenza',
  spore: 'sfx_die_influenza',
  splitter: 'sfx_die_bacil',
};

/** Bunyi peringatan serangan boss; pola spiral memakai bunyi cincin. */
export const BOSS_TELE_SFX: Record<BossAttack, SfxKey> = {
  ring: 'sfx_boss_tele_ring',
  dash: 'sfx_boss_tele_dash',
  summon: 'sfx_boss_tele_summon',
  spiral: 'sfx_boss_tele_ring',
};
