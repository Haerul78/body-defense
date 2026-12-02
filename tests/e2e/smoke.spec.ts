import { expect, test } from '@playwright/test';
import { activeScenes, bootGame, clickButton, collectErrors, waitForScene } from './helpers';

test('boot tanpa error dan memakai storage persisten', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  const storage = await page.evaluate(() => window.__BD__?.storage);
  expect(['indexeddb', 'localstorage']).toContain(storage);
  await page.screenshot({ path: 'test-results/title.png' });
  expect(errors).toEqual([]);
});

test('alur menu lewat klik: Title -> pilih sel -> peta -> Game (+HUD)', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await clickButton(page, 'Title', 'Main');
  await waitForScene(page, 'CharacterSelect');
  await clickButton(page, 'CharacterSelect', 'Neutrofil');
  await waitForScene(page, 'WorldMap');
  await clickButton(page, 'WorldMap', '1-1');
  await waitForScene(page, 'Game');
  await waitForScene(page, 'HUD');
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(['Game', 'HUD']));
  expect(errors).toEqual([]);
});

test('pause, lanjut, selesai stage, progres tersimpan setelah reload', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__?.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'HUD');

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await clickButton(page, 'Pause', 'Lanjutkan');
  await expect.poll(() => activeScenes(page)).not.toContain('Pause');

  await page.evaluate(() => window.__BD__?.endRun(true));
  await waitForScene(page, 'Result');
  expect(await activeScenes(page)).not.toContain('HUD');

  await page.reload();
  await page.waitForFunction(() => window.__BD__?.ready === true);
  const progress = await page.evaluate(() => {
    const scene = window.__BD__?.game.scene.getScene('Title');
    const save = scene?.registry.get('saveManager') as
      { current: { progress: Record<string, { cleared: boolean }> } } | undefined;
    return save?.current.progress['1-1'];
  });
  expect(progress?.cleared).toBe(true);
  expect(errors).toEqual([]);
});

test('semua scene menu dapat dibuka tanpa error', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  for (const key of ['Settings', 'Codex', 'ImmuneMemory', 'CharacterSelect', 'WorldMap', 'Title']) {
    await page.evaluate((k) => window.__BD__?.goto(k), key);
    await waitForScene(page, key);
  }
  expect(errors).toEqual([]);
});
