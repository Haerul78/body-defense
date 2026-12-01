/**
 * Pemilihan animasi pemain & arah mata — logika murni (tanpa Phaser).
 * Death tidak dipilih di sini: scene memutarnya sekali saat stage berakhir kalah.
 */
export type PlayerAnim = 'spawn' | 'idle' | 'move' | 'dash' | 'attack' | 'hit';

/** Lama tiap animasi sekali-putar, sama dengan total durasi frame di spesifikasi asset. */
export const PLAYER_ANIM_MS = { spawn: 330, attack: 120, hit: 140 } as const;

export interface PlayerAnimInput {
  now: number;
  moving: boolean;
  spawnUntil: number;
  hitUntil: number;
  dashUntil: number;
  attackUntil: number;
}

/** Prioritas: spawn > hit > dash > attack > move/idle. */
export function selectPlayerAnim(s: PlayerAnimInput): PlayerAnim {
  if (s.now < s.spawnUntil) return 'spawn';
  if (s.now < s.hitUntil) return 'hit';
  if (s.now < s.dashUntil) return 'dash';
  if (s.now < s.attackUntil) return 'attack';
  return s.moving ? 'move' : 'idle';
}

/**
 * Indeks frame mata (0..7 = E, SE, S, SW, W, NW, N, NE) dari vektor bidik.
 * Koordinat layar: y positif ke bawah.
 */
export function eyeFrame(aimX: number, aimY: number): number {
  return (Math.round(Math.atan2(aimY, aimX) / (Math.PI / 4)) + 8) % 8;
}
