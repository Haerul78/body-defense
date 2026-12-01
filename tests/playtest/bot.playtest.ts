import { appendFileSync, mkdirSync } from 'node:fs';
import { test, type Page } from '@playwright/test';

/**
 * Bot playtest (bukan bagian `npm run test:e2e`): memainkan stage lewat input virtual
 * dan mencatat hasil untuk menilai kesulitan. Jalankan: `npm run playtest:bot`.
 * Bot sengaja sederhana (pemain "rata-rata" yang tidak pernah lengah), jadi hasilnya
 * adalah sinyal kasar, bukan pengganti playtest manusia.
 */

interface BotResult {
  stageId: string;
  seed: number;
  win: boolean;
  score: number;
  rank: string | null;
  bestCombo: number;
  waveReached: number;
  damageTaken: number;
  seconds: number;
  minFps: number;
}

async function playStage(page: Page, stageId: string, seed: number): Promise<BotResult> {
  await page.goto('/');
  await page.waitForFunction(() => window.__BD__?.ready === true);
  await page.waitForFunction(() => window.__BD__?.activeScenes().includes('Title') ?? false);
  await page.evaluate(
    ([id, s]) => {
      const w = window as unknown as { __botResult?: unknown };
      w.__botResult = undefined;
      const bus = window.__BD__!.game.registry.get('events') as {
        on(e: string, fn: (r: unknown) => void): void;
      };
      bus.on('game:over', (r) => (w.__botResult = r));
      window.__BD__!.goto('Game', { stageId: id, seed: s });
    },
    [stageId, seed] as const,
  );
  await page.waitForFunction(() => window.__BD__?.play() != null);

  // Otak bot berjalan di halaman agar reaksinya tidak tertahan round-trip Playwright.
  await page.evaluate(() => {
    type P = { x: number; y: number };
    type S = {
      player: P;
      enemyPositions: P[];
      enemyBulletPositions: P[];
      pickupPositions: (P & { kind: string })[];
      hp: number;
      maxHp: number;
      shield: boolean;
      dashReady: boolean;
      ended: boolean;
      wave: number;
      damageTaken: number;
      elapsedMs: number;
      fps: number;
    };
    const w = window as unknown as { __botLast?: S; __botMinFps?: number; __botTimer?: number };
    w.__botMinFps = 999;
    const ARENA = { l: 16, t: 16, r: 624, b: 344 };
    w.__botTimer = window.setInterval(() => {
      const play = window.__BD__!.play();
      if (!play) return;
      const s = play.debugState() as unknown as S;
      w.__botLast = s;
      if (s.elapsedMs > 3000 && s.fps > 0) w.__botMinFps = Math.min(w.__botMinFps!, s.fps);
      if (s.ended) {
        play.debugSetVirtualInput(null);
        return;
      }
      const p = s.player;
      const dist = (a: P) => Math.hypot(a.x - p.x, a.y - p.y);
      let nearest: P | null = null;
      for (const e of s.enemyPositions) if (!nearest || dist(e) < dist(nearest)) nearest = e;

      let mx = 0;
      let my = 0;
      const push = (from: P, radius: number, weight: number) => {
        const d = dist(from);
        if (d > 0 && d < radius) {
          const f = (weight * (radius - d)) / radius;
          mx += ((p.x - from.x) / d) * f;
          my += ((p.y - from.y) / d) * f;
        }
      };
      for (const e of s.enemyPositions) push(e, 110, 1.2);
      for (const b of s.enemyBulletPositions) push(b, 60, 2.5);
      // Dinding: dorong kembali ke tengah bila terlalu dekat tepi.
      const wall = 50;
      if (p.x - ARENA.l < wall) mx += 1.5;
      if (ARENA.r - p.x < wall) mx -= 1.5;
      if (p.y - ARENA.t < wall) my += 1.5;
      if (ARENA.b - p.y < wall) my -= 1.5;
      // Item: ambil sayur bila HP kurang, barbel bila belum berperisai.
      for (const it of s.pickupPositions) {
        const want = (it.kind === 'sayur' && s.hp < s.maxHp) || (it.kind === 'barbel' && !s.shield);
        if (want) {
          const d = dist(it) || 1;
          mx += ((it.x - p.x) / d) * 1.0;
          my += ((it.y - p.y) / d) * 1.0;
        }
      }
      // Tidak ada ancaman dekat: mendekati musuh terdekat agar masuk jangkauan tembak (170 px).
      if (nearest && Math.hypot(mx, my) < 0.2 && dist(nearest) > 140) {
        mx += ((nearest.x - p.x) / dist(nearest)) * 0.8;
        my += ((nearest.y - p.y) / dist(nearest)) * 0.8;
      }
      const len = Math.hypot(mx, my);
      const moveX = len > 0.15 ? mx / len : 0;
      const moveY = len > 0.15 ? my / len : 0;

      const aim = nearest ? { x: nearest.x - p.x, y: nearest.y - p.y } : { x: 1, y: 0 };
      play.debugSetVirtualInput({ moveX, moveY, aimX: aim.x, aimY: aim.y, fire: nearest !== null });

      const danger =
        s.enemyPositions.some((e) => dist(e) < 24) ||
        s.enemyBulletPositions.some((b) => dist(b) < 22);
      if (danger && s.dashReady && (moveX !== 0 || moveY !== 0)) play.debugPress('dash');
    }, 33);
  });

  await page.waitForFunction(
    () => (window as unknown as { __botResult?: unknown }).__botResult !== undefined,
    undefined,
    { timeout: 300_000, polling: 500 },
  );
  return page.evaluate(
    ([id, s]) => {
      const w = window as unknown as {
        __botResult: { win: boolean; score: number; rank: string | null; bestCombo: number };
        __botLast: { wave: number; damageTaken: number; elapsedMs: number };
        __botMinFps: number;
        __botTimer: number;
      };
      window.clearInterval(w.__botTimer);
      return {
        stageId: id,
        seed: s,
        win: w.__botResult.win,
        score: w.__botResult.score,
        rank: w.__botResult.rank,
        bestCombo: w.__botResult.bestCombo,
        waveReached: w.__botLast.wave,
        damageTaken: w.__botLast.damageTaken,
        seconds: Math.round(w.__botLast.elapsedMs / 1000),
        minFps: w.__botMinFps,
      };
    },
    [stageId, seed] as const,
  );
}

const RUNS: [stageId: string, seed: number][] = [];
for (const [stageId, base] of [
  ['1-1', 1101],
  ['1-2', 1102],
  ['1-3', 1103],
] as const) {
  for (let i = 0; i < 3; i++) RUNS.push([stageId, base + i * 1000]);
}

for (const [stageId, seed] of RUNS) {
  test(`bot ${stageId} seed ${seed}`, async ({ page }) => {
    const r = await playStage(page, stageId, seed);
    mkdirSync('test-results', { recursive: true });
    appendFileSync('test-results/bot-playtest.jsonl', JSON.stringify(r) + '\n');
    console.log(JSON.stringify(r));
  });
}
