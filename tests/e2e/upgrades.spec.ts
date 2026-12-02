import { expect, test, type Page } from '@playwright/test';
import {
  activeScenes,
  bootGame,
  clickButton,
  collectErrors,
  skipWavesUntil,
  waitForScene,
} from './helpers';

/** Phase F batch 1: upgrade antar-wave, jam game saat jeda, serta peta & layar hasil. */

interface State {
  hp: number;
  maxHp: number;
  elapsedMs: number;
  pickups: number;
  playerBullets: number;
  upgrades: string[];
  player: { x: number; y: number };
}

const state = (page: Page): Promise<State> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as State);

async function startStage(page: Page, stageId = '1-1'): Promise<void> {
  await bootGame(page);
  await page.evaluate((id) => window.__BD__!.goto('Game', { stageId: id }), stageId);
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
}

const pickerOpen = (page: Page): Promise<boolean> =>
  page.evaluate(() => window.__BD__!.upgradePick() !== null);

/** Menyelesaikan wave sampai layar upgrade muncul. */
const openPicker = (page: Page): Promise<void> =>
  skipWavesUntil(page, () => pickerOpen(page), { pickUpgrades: false });

test('wave bersih: game dijeda, tawarkan 3 upgrade, pilihan keyboard diterapkan', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startStage(page);
  await openPicker(page);
  expect(await activeScenes(page)).toEqual(['HUD', 'UpgradePick']);
  const ids = await page.evaluate(() => window.__BD__!.upgradePick()!.optionIds());
  expect(new Set(ids).size).toBe(3);

  await page.waitForTimeout(700);
  await page.keyboard.press('2');
  await expect.poll(() => pickerOpen(page)).toBe(false);
  await waitForScene(page, 'Game');
  expect((await state(page)).upgrades).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('pilihan diabaikan selama jeda pengaman, dan melepas klik tembak tidak memilih', async ({
  page,
}) => {
  await startStage(page);
  // Pemain sedang menahan tombol tembak saat wave selesai.
  await page.mouse.move(40, 40);
  await page.mouse.down();
  await openPicker(page);
  expect(await page.evaluate(() => window.__BD__!.upgradePick()!.choose(0))).toBe(false);
  await page.waitForTimeout(700);

  // Lepaskan tepat di atas tombol kartu tengah (koordinat logis 320, 234).
  const at = await page.evaluate(() => {
    const r = window.__BD__!.game.canvas.getBoundingClientRect();
    return { x: r.left + (320 * r.width) / 640, y: r.top + (234 * r.height) / 360 };
  });
  await page.mouse.move(at.x, at.y);
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(await pickerOpen(page)).toBe(true);

  await clickButton(page, 'UpgradePick', 'Pilih 2');
  await expect.poll(() => pickerOpen(page)).toBe(false);
  await waitForScene(page, 'Game');
  expect((await state(page)).upgrades).toHaveLength(1);
});

test('jam game berhenti saat dijeda: item tidak ikut kedaluwarsa', async ({ page }) => {
  await startStage(page);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSpawnPickup('sayur');
    p.debugTeleportPlayer(60, 60);
  });
  await expect.poll(async () => (await state(page)).pickups).toBe(1);
  const before = (await state(page)).elapsedMs;

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await page.waitForTimeout(3000);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Game');
  await page.waitForTimeout(100);

  const after = await state(page);
  expect(after.elapsedMs - before).toBeLessThan(900);
  expect(after.pickups).toBe(1);
});

/** Perilaku bawaan Phaser (reset tombol saat scene dijeda); dijaga karena jeda kini lebih sering. */
test('tombol gerak yang dilepas saat jeda tidak membuat pemain terus berjalan', async ({
  page,
}) => {
  await startStage(page);
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await page.keyboard.up('d');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Game');
  await page.waitForTimeout(150);
  const x = (await state(page)).player.x;
  await page.waitForTimeout(400);
  expect((await state(page)).player.x).toBe(x);
});

/**
 * Menaruh dua musuh ber-HP besar segaris di kanan pemain, menembakkan tepat satu kali, lalu
 * mengembalikan damage yang diterima masing-masing.
 */
const oneVolleyAtTwoEnemies = (page: Page) =>
  page.evaluate(async () => {
    const play = window.__BD__!.play()!;
    play.debugKillAll();
    play.debugTeleportPlayer(200, 180);
    play.debugSpawn('bacil', 2);
    type E = {
      active: boolean;
      hp: number;
      texture: { key: string };
      body: { reset(x: number, y: number): void };
    };
    const scene = window.__BD__!.game.scene.getScene('Game')!;
    const enemies = (scene.children.list as unknown as E[]).filter(
      (c) => c.active && c.texture?.key === 'enemy_bacil' && typeof c.hp === 'number',
    );
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    enemies.forEach((e, i) => {
      e.hp = 999;
      e.body.reset(250 + i * 45, 180);
    });
    const aim = { moveX: 0, moveY: 0, aimX: 1, aimY: 0 };
    play.debugSetVirtualInput({ ...aim, fire: true });
    await frame();
    await frame();
    play.debugSetVirtualInput({ ...aim, fire: false });
    const t0 = performance.now();
    while (performance.now() - t0 < 600) await frame();
    return enemies.map((e) => 999 - e.hp);
  });

for (const [pierce, expected] of [
  [0, [1, 0]],
  [1, [1, 1]],
] as const) {
  test(`granula tembus ${pierce}: tiap musuh terkena paling banyak sekali`, async ({ page }) => {
    await startStage(page);
    if (pierce) await page.evaluate(() => window.__BD__!.play()!.debugGrantUpgrade('pierce'));
    expect(await oneVolleyAtTwoEnemies(page)).toEqual(expected);
  });
}

test('tembakan ganda dan membran tebal berlaku; "Ulangi" mengembalikan semuanya', async ({
  page,
}) => {
  await startStage(page);
  const volley = () =>
    page.evaluate(async () => {
      const play = window.__BD__!.play()!;
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const aim = { moveX: 0, moveY: 0, aimX: 1, aimY: 0 };
      play.debugSetVirtualInput({ ...aim, fire: true });
      await frame();
      await frame();
      play.debugSetVirtualInput({ ...aim, fire: false });
      return (play.debugState() as { playerBullets: number }).playerBullets;
    });
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugGrantUpgrade('multishot');
    p.debugGrantUpgrade('maxHp');
    p.debugGrantUpgrade('maxHp');
  });
  expect(await volley()).toBe(2);
  const s = await state(page);
  expect([s.hp, s.maxHp]).toEqual([4, 4]);
  expect(s.upgrades).toEqual(['Tembakan Ganda', 'Membran Tebal']);

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await clickButton(page, 'Pause', 'Ulangi');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  const fresh = await state(page);
  expect([fresh.maxHp, fresh.upgrades]).toEqual([3, []]);
});

const hasText = (page: Page, sceneKey: string, part: string): Promise<boolean> =>
  page.evaluate(
    ([sk, t]) =>
      window
        .__BD__!.game.scene.getScene(sk!)!
        .children.list.some((c) => (c as { text?: string }).text?.includes(t!) ?? false),
    [sceneKey, part],
  );

test('menang: layar hasil menawarkan stage berikutnya', async ({ page }) => {
  const errors = collectErrors(page);
  await startStage(page);
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  await clickButton(page, 'Result', 'Lanjut ke 1-2');
  await waitForScene(page, 'HUD');
  const stage = await page.evaluate(
    () => (window.__BD__!.play()!.debugState() as { stageId: string }).stageId,
  );
  expect(stage).toBe('1-2');
  expect(errors).toEqual([]);
});

test('menang stage terakhir (2-3): World 3 belum ada, dan 2-3 tetap terbuka di peta', async ({
  page,
}) => {
  await startStage(page, '2-3');
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  expect(await hasText(page, 'Result', 'World 3 segera hadir')).toBe(true);
  const lanjut = await page.evaluate(() =>
    window
      .__BD__!.game.scene.getScene('Result')!
      .children.list.some((c) => c.name.startsWith('btn:Lanjut')),
  );
  expect(lanjut).toBe(false);

  await clickButton(page, 'Result', 'Ke Peta');
  await waitForScene(page, 'WorldMap');
  expect(await hasText(page, 'WorldMap', 'Menangkan 1-1 dulu')).toBe(true);
  expect(await hasText(page, 'WorldMap', 'World 1 - Pembuluh Darah')).toBe(true);
  await clickButton(page, 'WorldMap', 'World 2 >');
  await expect.poll(() => hasText(page, 'WorldMap', 'World 2 - Paru-paru')).toBe(true);
  await clickButton(page, 'WorldMap', '2-3');
  await waitForScene(page, 'Game');
});
