import type * as Phaser from 'phaser';

export interface SpikeAnimReport {
  key: string;
  frames: number;
  durations: number[];
  repeat: number;
  yoyo: boolean;
}

export interface SpikeReport {
  textureLoaded: boolean;
  animations: SpikeAnimReport[];
}

/** Hook debug yang diimplementasikan scene Game (dipakai test e2e & playtest). */
export interface GameDebug {
  debugState(): Record<string, unknown>;
  debugKillAll(): number;
  debugSpawn(kind: string, count: number): number;
  debugSetInvincible(v: boolean): void;
  debugSkipWave(): void;
  debugDamagePlayer(n: number): string;
  debugSpawnPickup(kind: string): void;
  debugTeleportPlayer(x: number, y: number): void;
  /** Input virtual untuk bot playtest; null mengembalikan kontrol ke perangkat. */
  debugSetVirtualInput(
    v: { moveX: number; moveY: number; aimX: number; aimY: number; fire: boolean } | null,
  ): void;
  debugPress(action: string): void;
  debugStartBoss(): void;
  debugDamageBoss(n: number): string;
  debugShootBoss(): void;
  debugSetCurrentTime(ms: number): void;
  endRun(win: boolean): void;
}

/**
 * Handle debug untuk test e2e (Playwright) & playtest oleh Claude Code.
 * Aktif di build dev, atau di build produksi bila URL memuat `?debug`.
 */
export interface DebugApi {
  game: Phaser.Game;
  ready: boolean;
  storage: string | null;
  spike: SpikeReport | null;
  goto(sceneKey: string, data?: object): void;
  activeScenes(): string[];
  endRun(win: boolean): void;
  /** Scene Game yang sedang aktif, atau null. */
  play(): GameDebug | null;
}

declare global {
  interface Window {
    __BD__?: DebugApi;
  }
}

export const debugEnabled = (): boolean =>
  import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');

export function installDebugApi(game: Phaser.Game): void {
  if (!debugEnabled()) return;
  window.__BD__ = {
    game,
    ready: false,
    storage: null,
    spike: null,
    goto(sceneKey, data) {
      for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
      game.scene.start(sceneKey, data);
    },
    activeScenes: () => game.scene.getScenes(true).map((s) => s.scene.key),
    endRun(win) {
      this.play()?.endRun(win);
    },
    play() {
      const s = game.scene.getScene('Game');
      return s && s.sys.isActive() ? (s as unknown as GameDebug) : null;
    },
  };
}

export function markReady(_game: Phaser.Game, storage: string): void {
  if (window.__BD__) {
    window.__BD__.ready = true;
    window.__BD__.storage = storage;
  }
}

export function setSpikeReport(_game: Phaser.Game, report: SpikeReport): void {
  if (window.__BD__) window.__BD__.spike = report;
}
