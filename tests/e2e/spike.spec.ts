import { expect, test } from '@playwright/test';
import { bootGame, collectErrors, waitForScene } from './helpers';

/**
 * Spike Phase A (addendum A.0): memverifikasi asumsi teknis sebelum produksi asset.
 */

test('SPIKE-1: sheet + JSON format Aseprite termuat via load.aseprite di Phaser 4.2.1', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__?.goto('AssetPreview'));
  await waitForScene(page, 'AssetPreview');
  await page.waitForFunction(() => window.__BD__?.spike != null);
  const spike = await page.evaluate(() => window.__BD__?.spike);
  expect(spike?.textureLoaded).toBe(true);
  expect(spike?.animations).toEqual([
    { key: 'spike_blob_idle', frames: 2, durations: [100, 150], repeat: -1, yoyo: false },
    { key: 'spike_blob_hit', frames: 2, durations: [80, 80], repeat: 0, yoyo: false },
  ]);
  await page.screenshot({ path: 'test-results/spike-asset-preview.png' });
  expect(errors).toEqual([]);
});

const DISPLAYS = [
  { name: 'laptop 1920x1080 @125% (layar logis 1536x864)', width: 1536, height: 864, dpr: 1.25 },
  { name: '1366x768 @100%', width: 1366, height: 768, dpr: 1 },
  { name: '1920x1080 @150% (layar logis 1280x720)', width: 1280, height: 720, dpr: 1.5 },
  { name: 'jendela sempit 800x900', width: 800, height: 900, dpr: 1 },
];

for (const d of DISPLAYS) {
  test(`SPIKE-2: kanvas utuh terlihat & 16:9 - ${d.name}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: d.width, height: d.height },
      deviceScaleFactor: d.dpr,
    });
    const page = await context.newPage();
    await bootGame(page);
    const box = await page.evaluate(() => {
      const r = window.__BD__!.game.canvas.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    // Seluruh kanvas di dalam viewport (masalah versi Java: jendela 1200x1000 terpotong).
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.y).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.w).toBeLessThanOrEqual(d.width + 0.5);
    expect(box.y + box.h).toBeLessThanOrEqual(d.height + 0.5);
    expect(box.w / box.h).toBeCloseTo(16 / 9, 1);
    // Memakai minimal 95% dari sisi pembatas.
    expect(Math.max(box.w / d.width, box.h / d.height)).toBeGreaterThan(0.95);
    await context.close();
  });
}
