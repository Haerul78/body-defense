import { expect, test, type Page } from '@playwright/test';
import { activeScenes, bootGame, collectErrors, waitForScene } from './helpers';

/**
 * Phase B: gameplay inti + regresi bug versi Java (docs/11-phase-a-report.md, skill bd-testing-optimization).
 */

interface State {
  hp: number;
  shield: boolean;
  score: number;
  combo: number;
  wave: number;
  enemies: number;
  pending: number;
  playerBullets: number;
  pickups: number;
  player: { x: number; y: number };
  enemyPositions: { x: number; y: number }[];
  spawnDistances: number[];
  ended: boolean;
  fps: number;
}

const state = (page: Page): Promise<State> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as State);

async function startStage(page: Page, stageId = '1-1'): Promise<void> {
  await bootGame(page);
  await page.evaluate((id) => window.__BD__!.goto('Game', { stageId: id }), stageId);
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
}

/** Koordinat dunia game -> koordinat layar untuk mouse. */
async function toScreen(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([gx, gy]) => {
      const g = window.__BD__!.game;
      const r = g.canvas.getBoundingClientRect();
      return {
        x: r.left + (gx * r.width) / g.scale.width,
        y: r.top + (gy * r.height) / g.scale.height,
      };
    },
    [x, y] as const,
  );
}

test('tembakan pertama instan dan peluru membunuh musuh (skor & combo naik)', async ({ page }) => {
  const errors = collectErrors(page);
  await startStage(page);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugSpawn('bacil', 1);
  });
  const s0 = await state(page);
  const target = s0.enemyPositions[0]!;
  const scr = await toScreen(page, target.x, target.y);
  await page.mouse.move(scr.x, scr.y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  expect((await state(page)).playerBullets).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await state(page)).score, { timeout: 5000 }).toBeGreaterThan(0);
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('i-frame: damage beruntun hanya mengurangi 1 HP; HP 0 -> kalah, loop berhenti', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startStage(page);
  const results = await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    return [p.debugDamagePlayer(1), p.debugDamagePlayer(1), p.debugDamagePlayer(1)];
  });
  expect(results).toEqual(['hit', 'ignored', 'ignored']);
  expect((await state(page)).hp).toBe(2);

  for (const expected of ['hit', 'dead']) {
    await page.waitForTimeout(1050);
    expect(await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(1))).toBe(expected);
  }
  expect((await state(page)).ended).toBe(true);
  await waitForScene(page, 'Result');
  // Regresi Java: setelah stage selesai tidak ada scene Game/HUD yang terus berjalan.
  expect(await activeScenes(page)).toEqual(['Result']);
  expect(await page.evaluate(() => window.__BD__!.play())).toBeNull();
  expect(errors).toEqual([]);
});

test('perisai (barbel) menyerap satu serangan; sayur memulihkan 1 HP', async ({ page }) => {
  await startStage(page);
  await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(1));
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSpawnPickup('sayur');
  });
  await expect.poll(async () => (await state(page)).hp, { timeout: 3000 }).toBe(3); // magnet menarik pickup
  await page.waitForTimeout(1050);
  await page.evaluate(() => window.__BD__!.play()!.debugSpawnPickup('barbel'));
  await expect.poll(async () => (await state(page)).shield, { timeout: 3000 }).toBe(true);
  expect(await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(5))).toBe('shielded');
  const s = await state(page);
  expect(s.hp).toBe(3);
  expect(s.shield).toBe(false);
});

test('dash memberi i-frame dan menggerakkan pemain cepat', async ({ page }) => {
  await startStage(page);
  const before = (await state(page)).player;
  await page.keyboard.down('d');
  await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  expect(await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(1))).toBe('ignored');
  await page.waitForTimeout(150);
  await page.keyboard.up('d');
  const after = (await state(page)).player;
  // 150 ms dash @420 px/s ~ 63 px (+ jalan biasa); jauh lebih dari 0,2 s jalan @150 px/s (= 30 px).
  expect(after.x - before.x).toBeGreaterThan(45);
});

test('spawn masuk dari tepi dengan jarak aman dari pemain (regresi: spawn di atas pemain)', async ({
  page,
}) => {
  await startStage(page);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  // Wave 1 (6 basil) + sebagian wave 2; pemain diam di tengah.
  await expect
    .poll(async () => (await state(page)).spawnDistances.length, { timeout: 15000 })
    .toBeGreaterThanOrEqual(6);
  const s = await state(page);
  // Jarak tiap musuh ke pemain pada saat ia muncul >= safeRadius (90).
  for (const d of s.spawnDistances) expect(d).toBeGreaterThanOrEqual(90);
});

test('pause membekukan dunia game', async ({ page }) => {
  await startStage(page);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugSpawn('bacil', 3);
  });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  const pos1 = await page.evaluate(() => {
    const g = window.__BD__!.game.scene.getScene('Game') as unknown as {
      debugState(): { enemyPositions: unknown };
    };
    return JSON.stringify(g.debugState().enemyPositions);
  });
  await page.waitForTimeout(700);
  const pos2 = await page.evaluate(() => {
    const g = window.__BD__!.game.scene.getScene('Game') as unknown as {
      debugState(): { enemyPositions: unknown };
    };
    return JSON.stringify(g.debugState().enemyPositions);
  });
  expect(pos2).toBe(pos1);
});

test('menang 1-1: rank & progres tersimpan, 1-2 terbuka di peta', async ({ page }) => {
  const errors = collectErrors(page);
  await startStage(page);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  for (let i = 0; i < 40; i++) {
    const done = await page.evaluate(() => {
      const p = window.__BD__!.play();
      if (!p) return true;
      p.debugSkipWave();
      return (p.debugState() as { ended: boolean }).ended;
    });
    if (done) break;
    await page.waitForTimeout(300);
  }
  await waitForScene(page, 'Result');
  const progress = await page.evaluate(() => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      current: {
        progress: Record<string, { cleared: boolean; bestRank: string | null }>;
        codex: string[];
      };
    };
    return { p: save.current.progress['1-1'], codex: save.current.codex };
  });
  expect(progress.p?.cleared).toBe(true);
  expect(['S', 'A', 'B', 'C']).toContain(progress.p?.bestRank);
  expect(progress.codex.length).toBeGreaterThan(0);
  await page.evaluate(() => window.__BD__!.goto('WorldMap'));
  await waitForScene(page, 'WorldMap');
  const has12 = await page.evaluate(
    () => window.__BD__!.game.scene.getScene('WorldMap')!.children.getByName('btn:1-2') != null,
  );
  expect(has12).toBe(true);
  expect(errors).toEqual([]);
});

test('performa: 150 musuh aktif tetap mendekati 60 FPS', async ({ page }) => {
  await startStage(page);
  const spawned = await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    return p.debugSpawn('coccus', 75) + p.debugSpawn('bacil', 75);
  });
  expect(spawned).toBe(150);
  await page.waitForTimeout(1500);
  const samples: number[] = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500);
    samples.push((await state(page)).fps);
  }
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  test
    .info()
    .annotations.push({ type: 'fps', description: `${avg.toFixed(1)} (${samples.join(', ')})` });
  console.log(`FPS rata-rata dengan 150 musuh: ${avg.toFixed(1)} [${samples.join(', ')}]`);
  expect((await state(page)).enemies).toBeGreaterThanOrEqual(140);
  expect(avg).toBeGreaterThanOrEqual(55);
});
