import { expect, test, type Page } from '@playwright/test';
import {
  activeScenes,
  bootGame,
  clickButton,
  collectErrors,
  skipWavesUntil,
  waitForScene,
} from './helpers';

/** Kandidat rilis: jeda otomatis saat jendela kehilangan fokus atau tab disembunyikan. */

const start = async (page: Page, stageId = '1-1'): Promise<void> => {
  await page.evaluate((s) => window.__BD__!.goto('Game', { stageId: s }), stageId);
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  await page.waitForTimeout(300);
};

const blur = (page: Page): Promise<void> =>
  page.evaluate(() => void window.dispatchEvent(new Event('blur')));

const elapsed = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      (
        window.__BD__!.game.scene.getScene('Game') as unknown as {
          debugState(): { elapsedMs: number };
        }
      ).debugState().elapsedMs,
  );

test('jendela kehilangan fokus: game dijeda, waktu berhenti, bisa dilanjutkan', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await start(page);
  await blur(page);
  await waitForScene(page, 'Pause');
  expect(await activeScenes(page)).not.toContain('Game');
  const t0 = await elapsed(page);
  await blur(page); // kehilangan fokus lagi saat sudah jeda tidak menumpuk apa pun
  await page.waitForTimeout(700);
  expect(await elapsed(page)).toBe(t0);

  await clickButton(page, 'Pause', 'Lanjutkan');
  await waitForScene(page, 'Game');
  await expect.poll(() => elapsed(page)).toBeGreaterThan(t0 + 200);
  expect(await activeScenes(page)).not.toContain('Pause');
  expect(errors).toEqual([]);
});

test('tab disembunyikan: game dijeda', async ({ page }) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitForScene(page, 'Pause');
  expect(await activeScenes(page)).not.toContain('Game');
});

test('tidak membuka jeda di layar upgrade, layar hasil, atau menu', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await blur(page);
  await page.waitForTimeout(300);
  expect(await activeScenes(page)).toEqual(['Title']);

  await start(page);
  await skipWavesUntil(page, async () => (await activeScenes(page)).includes('UpgradePick'), {
    pickUpgrades: false,
  });
  await blur(page);
  await page.waitForTimeout(300);
  expect(await activeScenes(page)).not.toContain('Pause');

  // Setelah beberapa kali masuk stage, pendengar lama tidak tertinggal.
  const listeners = () => page.evaluate(() => window.__BD__!.game.events.listenerCount('blur'));
  await start(page);
  const once = await listeners();
  await start(page);
  await start(page);
  expect(await listeners()).toBe(once);
  await page.evaluate(() => window.__BD__!.endRun(true));
  await blur(page);
  await waitForScene(page, 'Result');
  await blur(page);
  await page.waitForTimeout(300);
  expect(await activeScenes(page)).not.toContain('Pause');
  expect(errors).toEqual([]);
});

test('petunjuk kontrol menyebut Q di layar game dan layar jeda', async ({ page }) => {
  await bootGame(page);
  await start(page);
  const texts = (scene: string) =>
    page.evaluate(
      (k) =>
        (
          window.__BD__!.game.scene.getScene(k)!.children.list as unknown as {
            text?: string;
          }[]
        ).flatMap((c) => c.text ?? []),
      scene,
    );
  const controls = 'WASD gerak | klik tembak | Space dash | Q jurus | Esc jeda';
  expect(await texts('Game')).toContain(controls);
  await blur(page);
  await waitForScene(page, 'Pause');
  expect(await texts('Pause')).toContain(controls);
});
