import type { FactPick } from './codex';
import type { Rank } from './save/SaveData';

/**
 * Event bus bertipe tanpa dependensi Phaser (bisa diuji di Node).
 * Dipakai untuk komunikasi Game <-> HUD <-> overlay tanpa referensi langsung antar scene.
 */
export type EventMap = Record<string, unknown[]>;
type Listener<A extends unknown[]> = (...args: A) => void;

export class TypedEventBus<M extends EventMap> {
  private listeners = new Map<keyof M, Set<Listener<never[]>>>();

  on<K extends keyof M>(event: K, fn: Listener<M[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as unknown as Listener<never[]>);
    return () => this.off(event, fn);
  }

  once<K extends keyof M>(event: K, fn: Listener<M[K]>): () => void {
    const off = this.on(event, ((...args: M[K]) => {
      off();
      fn(...args);
    }) as Listener<M[K]>);
    return off;
  }

  off<K extends keyof M>(event: K, fn: Listener<M[K]>): void {
    this.listeners.get(event)?.delete(fn as unknown as Listener<never[]>);
  }

  emit<K extends keyof M>(event: K, ...args: M[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) (fn as unknown as Listener<M[K]>)(...args);
  }

  clear(): void {
    this.listeners.clear();
  }

  listenerCount<K extends keyof M>(event: K): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

export interface BossHud {
  name: string;
  hp: number;
  maxHp: number;
  phaseThresholds: readonly number[];
}

export interface UpgradeOption {
  id: string;
  name: string;
  description: string;
  /** Tingkat yang akan didapat bila dipilih. */
  level: number;
  maxLevel: number;
}

export interface RunResult {
  stageId: string;
  win: boolean;
  score: number;
  rank: Rank | null;
  bestCombo: number;
  newBest: boolean;
  /** Id entri Ensiklopedia yang baru terbuka di run ini. */
  newEntries: string[];
  /** Satu fakta kesehatan bersumber untuk layar hasil. */
  fact: FactPick | null;
  /** Memori Imun dari run ini dan saldo sesudahnya. */
  memory: { earned: number; total: number };
  /** Id sel yang terbuka berkat kemenangan ini. */
  newCharacters: string[];
}

/** Peta event game. Tambahkan event baru di sini agar tetap bertipe. */
export type GameEvents = {
  'hud:hp': [hp: number, maxHp: number];
  'hud:shield': [active: boolean];
  'hud:score': [score: number, combo: number, multiplier: number];
  /** wave = -1 berarti pertarungan boss. */
  'hud:wave': [wave: number, total: number];
  'hud:boss': [boss: BossHud | null];
  /** Kesiapan dash 0..1 (1 = siap). */
  'hud:dash': [ready: number];
  /** Teks besar sementara di tengah layar (mis. "WAVE 2"). */
  /** Kesiapan kemampuan aktif 0..1; `id` kosong bila sel tidak punya kemampuan. */
  'hud:ability': [ready: number, id: string];
  'hud:banner': [text: string];
  /** Power-up sementara yang aktif; `left` = sisa waktu 0..1. */
  'hud:powerups': [list: { kind: string; left: number }[]];
  'game:pause': [];
  'game:resume': [];
  'upgrade:chosen': [id: string];
  'game:over': [result: RunResult];
  'settings:changed': [];
};

export type GameEventBus = TypedEventBus<GameEvents>;
