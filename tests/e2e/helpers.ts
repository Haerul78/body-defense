import { expect, type Page } from '@playwright/test';

/** Mengumpulkan error konsol & error halaman; dipanggil sebelum page.goto. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

export async function bootGame(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await page.waitForFunction(() => window.__BD__?.ready === true, undefined, { timeout: 15_000 });
  await waitForScene(page, 'Title');
}

export async function waitForScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => window.__BD__?.activeScenes().includes(k) ?? false, key, {
    timeout: 10_000,
  });
}

export async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__BD__?.activeScenes() ?? []);
}

/** Klik tombol placeholder berdasarkan label, memakai posisi game object -> koordinat layar. */
export async function clickButton(page: Page, sceneKey: string, label: string): Promise<void> {
  const pos = await page.evaluate(
    ([sk, lb]) => {
      const api = window.__BD__;
      if (!api) return null;
      const scene = api.game.scene.getScene(sk);
      const btn = scene?.children.getByName(`btn:${lb}`) as {
        x: number;
        y: number;
        parentContainer?: unknown;
      } | null;
      if (!btn) return null;
      const canvas = api.game.canvas.getBoundingClientRect();
      const sx = canvas.width / api.game.scale.width;
      const sy = canvas.height / api.game.scale.height;
      return { x: canvas.left + btn.x * sx, y: canvas.top + btn.y * sy };
    },
    [sceneKey, label] as const,
  );
  expect(pos, `tombol "${label}" di scene ${sceneKey}`).not.toBeNull();
  await page.mouse.click(pos!.x, pos!.y);
}

/**
 * Menyelesaikan wave demi wave sampai `done()` benar. Layar upgrade yang muncul di antara wave
 * dijawab dengan pilihan pertama, kecuali `pickUpgrades: false`.
 */
export async function skipWavesUntil(
  page: Page,
  done: () => Promise<boolean>,
  opts: { pickUpgrades?: boolean; timeout?: number } = {},
): Promise<void> {
  const pick = opts.pickUpgrades ?? true;
  await expect
    .poll(
      async () => {
        if (await done()) return true;
        await page.evaluate((choose) => {
          const picker = window.__BD__!.upgradePick();
          if (picker) {
            if (choose) picker.choose(0);
          } else window.__BD__!.play()?.debugSkipWave();
        }, pick);
        return done();
      },
      { timeout: opts.timeout ?? 45_000, intervals: [300] },
    )
    .toBe(true);
}

/**
 * Menunggu jam GAME maju `ms`. Jeda jam dinding tidak setara: saat browser lambat, game
 * berjalan lebih sedikit (atau lebih banyak pemeriksaan tertunda) daripada yang diasumsikan.
 */
export async function waitGameMs(page: Page, ms: number): Promise<void> {
  const elapsed = () =>
    page.evaluate(
      () => (window.__BD__!.play()!.debugState() as unknown as { elapsedMs: number }).elapsedMs,
    );
  const start = await elapsed();
  await expect
    .poll(elapsed, { timeout: 15_000, intervals: [50] })
    .toBeGreaterThanOrEqual(start + ms);
}

/**
 * Gamepad palsu: Phaser membaca `navigator.getGamepads()` tiap frame. Panggil SEBELUM `bootGame`.
 * Tombol standar: 0=A, 1=B, 9=Start, 12-15=D-pad atas/bawah/kiri/kanan.
 */
export async function installFakePad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      id: 'Fake Pad (e2e)',
      index: 0,
      connected: true,
      mapping: 'standard',
      // Phaser mengabaikan pembacaan yang timestamp-nya lebih lama dari saat pad dibuat.
      timestamp: 1e12,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
}

export const PAD = { A: 0, B: 1, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

/** Menahan atau melepas satu tombol gamepad palsu. */
export function padSet(page: Page, button: number, down: boolean): Promise<void> {
  return page.evaluate(
    ([b, d]) => {
      const pad = (
        window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }
      ).__pad;
      pad.buttons[b!]!.pressed = d as boolean;
      pad.buttons[b!]!.value = d ? 1 : 0;
    },
    [button, down] as const,
  );
}

/** Mengatur stik kiri (-1..1). */
export function padStick(page: Page, x: number, y: number): Promise<void> {
  return page.evaluate(
    ([sx, sy]) => {
      (window as unknown as { __pad: { axes: number[] } }).__pad.axes.splice(0, 2, sx!, sy!);
    },
    [x, y] as const,
  );
}

/** Frame game yang sudah berjalan; dipakai agar tekanan gamepad pasti terbaca Phaser. */
const frames = (page: Page): Promise<number> =>
  page.evaluate(() => (window.__BD__!.game.loop as unknown as { frame: number }).frame);

/** Menekan lalu melepas tombol gamepad, dengan jeda beberapa frame di tiap sisi. */
export async function padTap(page: Page, button: number): Promise<void> {
  const wait = async (n: number): Promise<void> => {
    const start = await frames(page);
    await expect.poll(() => frames(page), { intervals: [16] }).toBeGreaterThanOrEqual(start + n);
  };
  await padSet(page, button, true);
  await wait(3);
  await padSet(page, button, false);
  await wait(3);
}

/** Nama tombol yang sedang difokuskan di scene `key` (mis. "btn:Main"). */
export function focusedButton(page: Page, key: string): Promise<string | null> {
  return page.evaluate(
    (k) => (window.__BD__!.game.scene.getScene(k)!.data.get('menuFocus') as string | null) ?? null,
    key,
  );
}
