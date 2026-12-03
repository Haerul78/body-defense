import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, waitForScene } from '../e2e/helpers';

/** Kandidat rilis (roadmap Phase G): build produksi, bukan server dev. */

const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;
const MIN_FPS = 45;

/** Respons gagal dan jumlah byte yang diunduh (ukuran isi, tanpa kompresi). */
function watchNetwork(page: Page): { failed: string[]; paths: string[]; bytes(): Promise<number> } {
  const failed: string[] = [];
  const paths: string[] = [];
  const sizes: Promise<number>[] = [];
  page.on('response', (r) => {
    // WebKit ikut melaporkan URL blob buatan loader; itu bukan unduhan dari server.
    if (r.url().startsWith('blob:')) return;
    paths.push(new URL(r.url()).pathname);
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    else
      sizes.push(
        r.body().then(
          (b) => b.length,
          () => 0,
        ),
      );
  });
  page.on('requestfailed', (r) => failed.push(`gagal ${r.url()}`));
  return {
    failed,
    paths,
    bytes: async () => (await Promise.all(sizes)).reduce((a, b) => a + b, 0),
  };
}

const texts = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate((key) => {
    type Node = { type: string; text?: string; list?: Node[] };
    const flat = (nodes: Node[]): Node[] =>
      nodes.flatMap((n) => (n.type === 'Container' ? flat(n.list ?? []) : [n]));
    return flat(window.__BD__!.game.scene.getScene(key)!.children.list as unknown as Node[])
      .filter((n) => n.type === 'Text')
      .map((n) => n.text ?? '');
  }, scene);

test('muat pertama: tanpa error atau berkas hilang, unduhan di bawah 10 MB', async ({ page }) => {
  const errors = collectErrors(page);
  const net = watchNetwork(page);
  await bootGame(page, '/?debug');
  await page.waitForLoadState('networkidle');
  const bytes = await net.bytes();
  test.info().annotations.push({ type: 'unduhan', description: `${(bytes / 1e6).toFixed(2)} MB` });
  console.log(`unduhan pertama: ${(bytes / 1e6).toFixed(2)} MB, ${net.paths.length} berkas`);
  expect(net.failed).toEqual([]);
  expect(errors).toEqual([]);
  expect(bytes).toBeGreaterThan(500_000);
  expect(bytes).toBeLessThan(MAX_DOWNLOAD_BYTES);
  expect(net.paths.filter((p) => p.includes('spike') || p.includes('art-source'))).toEqual([]);
});

test('tanpa ?debug: API debug tidak terpasang dan game tetap tampil', async ({ page }) => {
  const errors = collectErrors(page);
  const net = watchNetwork(page);
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => typeof window.__BD__)).toBe('undefined');
  expect(net.failed).toEqual([]);
  expect(errors).toEqual([]);
});

test('build menyertakan teks lisensi pustaka dan font', async ({ request }) => {
  const libs = await (await request.get('/THIRD-PARTY-LICENSES.txt')).text();
  for (const needed of ['Phaser Studio Inc.', 'Jake Archibald', 'END OF TERMS AND CONDITIONS'])
    expect(libs).toContain(needed);
  const font = await (await request.get('/assets/fonts/PressStart2P-OFL.txt')).text();
  expect(font).toContain('SIL OPEN FONT LICENSE');
});

test('ikon halaman terpasang dengan jalur relatif', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page
    .locator('link[rel="icon"]')
    .evaluateAll((links) => links.map((l) => l.getAttribute('href') ?? ''));
  expect(hrefs).toHaveLength(2);
  for (const href of hrefs) {
    // Jalur absolut akan gagal saat disajikan dari subfolder.
    expect(href.startsWith('/')).toBe(false);
    const res = await page.request.get(new URL(href, page.url()).href);
    expect(res.status(), href).toBe(200);
    expect(res.headers()['content-type'], href).toContain('image/png');
  }
});

test('menu produksi tidak menampilkan tombol pengembang', async ({ page }) => {
  await bootGame(page, '/?debug');
  const labels = await texts(page, 'Title');
  expect(labels).toContain('BODY DEFENSE');
  expect(labels.filter((t) => /Tes Boss|Asset Preview|Dengar Audio/.test(t))).toEqual([]);
});

test('semua stage dan kedua boss berjalan tanpa error, FPS cukup', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page, '/?debug');
  const runs = [
    ['1-1', false],
    ['1-2', false],
    ['1-3', false],
    ['2-1', false],
    ['2-2', false],
    ['2-3', false],
    ['1-3', true],
    ['2-3', true],
  ] as const;
  for (const [stageId, startAtBoss] of runs) {
    await page.evaluate((data) => window.__BD__!.goto('Game', data), { stageId, startAtBoss });
    await waitForScene(page, 'Game');
    await page.evaluate(() => {
      const g = window.__BD__!.play()!;
      g.debugSetInvincible(true);
      g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0.3, fire: true });
    });
    await page.waitForTimeout(5000);
    const info = await page.evaluate(() => ({
      fps: window.__BD__!.game.loop.actualFps,
      elapsed: (window.__BD__!.play()!.debugState() as unknown as { elapsedMs: number }).elapsedMs,
    }));
    console.log(`${stageId}${startAtBoss ? ' boss' : ''}: ${info.fps.toFixed(1)} FPS`);
    expect(info.elapsed, stageId).toBeGreaterThan(3000);
    expect(info.fps, stageId).toBeGreaterThan(MIN_FPS);
  }
  expect(errors).toEqual([]);
});

test('progres tersimpan setelah halaman dimuat ulang', async ({ page }) => {
  await bootGame(page, '/?debug');
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.endRun(true));
  await waitForScene(page, 'Result');
  const read = () =>
    page.evaluate(() => {
      const save = window.__BD__!.game.registry.get('saveManager') as {
        current: { progress: Record<string, { cleared: boolean }> };
      };
      return save.current.progress['1-1']?.cleared ?? false;
    });
  expect(await read()).toBe(true);
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForFunction(() => window.__BD__?.ready === true);
  expect(await read()).toBe(true);
});

test('bisa disajikan dari subfolder (seperti itch.io atau GitHub Pages)', async ({ page }) => {
  const errors = collectErrors(page);
  const net = watchNetwork(page);
  // Semua permintaan di bawah /games/bd/ diteruskan ke akar server; jalur absolut akan lolos dari sini.
  await page.route('**/games/bd/**', async (route) => {
    const url = route.request().url().replace('/games/bd/', '/');
    await route.fulfill({ response: await route.fetch({ url }) });
  });
  await bootGame(page, '/games/bd/index.html?debug');
  await page.waitForLoadState('networkidle');
  expect(net.paths.filter((p) => !p.startsWith('/games/bd/'))).toEqual([]);
  expect(net.failed).toEqual([]);
  expect(errors).toEqual([]);
});
