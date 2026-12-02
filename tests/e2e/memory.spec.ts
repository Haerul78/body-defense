import { expect, test, type Page } from '@playwright/test';
import {
  bootGame,
  clickButton,
  collectErrors,
  focusedButton,
  skipWavesUntil,
  waitForScene,
} from './helpers';

/** Phase F batch 5: Memori Imun (mata uang meta dari skor, peningkatan permanen kecil). */

interface SaveView {
  immuneMemory: number;
  perks: Record<string, number>;
}

const readSave = (page: Page): Promise<SaveView> =>
  page.evaluate(() => {
    const s = (window.__BD__!.game.registry.get('saveManager') as { current: SaveView }).current;
    return { immuneMemory: s.immuneMemory, perks: { ...s.perks } };
  });

const patchSave = (page: Page, patch: Partial<SaveView>) =>
  page.evaluate(async (p) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: SaveView) => void): Promise<void>;
    };
    await save.update((d) => {
      if (p.immuneMemory !== undefined) d.immuneMemory = p.immuneMemory;
      if (p.perks !== undefined) d.perks = p.perks;
    });
  }, patch);

/** Teks yang berdiri sendiri di scene (bukan label tombol). */
const texts = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate(
    (k) =>
      (
        window.__BD__!.game.scene.getScene(k)!.children.list as unknown as {
          type: string;
          text?: string;
        }[]
      )
        .filter((c) => c.type === 'Text')
        .map((c) => c.text ?? ''),
    scene,
  );

const waitFocus = (page: Page, scene: string, name: string) =>
  expect.poll(() => focusedButton(page, scene)).toBe(name);

const openMemory = async (page: Page): Promise<void> => {
  await page.evaluate(() => window.__BD__!.goto('ImmuneMemory'));
  await waitForScene(page, 'ImmuneMemory');
  await page.waitForTimeout(300); // lewat jeda pengaman Enter
};

test('layar Memori Imun: dibuka dari judul dengan keyboard, membeli dengan Enter, Esc kembali', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await patchSave(page, { immuneMemory: 100 });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'Title', 'btn:Memori Imun');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'ImmuneMemory');
  await waitFocus(page, 'ImmuneMemory', 'btn:Laju Tembak');
  expect(await texts(page, 'ImmuneMemory')).toContain('Saldo: 100 Memori Imun');

  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await expect.poll(() => readSave(page)).toEqual({ immuneMemory: 70, perks: { fireRate: 1 } });
  const after = await texts(page, 'ImmuneMemory');
  expect(after).toContain('Saldo: 70 Memori Imun');
  expect(after).toContain('Laju Tembak naik ke tingkat 1');
  expect(after.some((t) => t.startsWith('Lv 1/5') && t.includes('+3%'))).toBe(true);
  expect(after.some((t) => t.includes('Berikutnya +6%: 60 Memori'))).toBe(true);

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
  expect(errors).toEqual([]);
});

test('Memori kurang: tidak membeli, saldo tetap, dan ada penjelasan', async ({ page }) => {
  await bootGame(page);
  await patchSave(page, { immuneMemory: 29 });
  await openMemory(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => texts(page, 'ImmuneMemory')).toContain('Memori kurang (butuh 30)');
  expect(await readSave(page)).toEqual({ immuneMemory: 29, perks: {} });
});

test('tingkat maksimal menolak pembelian; Atur Ulang mengembalikan semua Memori', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, { immuneMemory: 0, perks: { magnet: 3 } });
  await openMemory(page);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'ImmuneMemory', 'btn:Daya Pikat');
  await page.keyboard.press('Enter');
  await expect.poll(() => texts(page, 'ImmuneMemory')).toContain('Daya Pikat sudah maksimal');
  expect(await readSave(page)).toEqual({ immuneMemory: 0, perks: { magnet: 3 } });

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'ImmuneMemory', 'btn:Atur Ulang');
  await page.keyboard.press('Enter');
  // 20 + 40 + 60 untuk tiga tingkat Daya Pikat.
  await expect.poll(() => readSave(page)).toEqual({ immuneMemory: 120, perks: {} });
  expect(await texts(page, 'ImmuneMemory')).toContain('120 Memori dikembalikan');

  await page.keyboard.press('Enter');
  await expect.poll(() => texts(page, 'ImmuneMemory')).toContain('Belum ada yang dibeli');
  expect((await readSave(page)).immuneMemory).toBe(120);
});

test('pembelian tersimpan dan bertahan setelah halaman dimuat ulang (klik mouse)', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, { immuneMemory: 200 });
  await openMemory(page);
  await clickButton(page, 'ImmuneMemory', 'Laju Tembak');
  await clickButton(page, 'ImmuneMemory', 'Laju Tembak');
  await clickButton(page, 'ImmuneMemory', 'Kulit Sigap');
  // 30 + 60 + 40
  await expect
    .poll(() => readSave(page))
    .toEqual({
      immuneMemory: 70,
      perks: { fireRate: 2, hitInvuln: 1 },
    });

  await bootGame(page); // memuat ulang dari penyimpanan
  expect(await readSave(page)).toEqual({ immuneMemory: 70, perks: { fireRate: 2, hitInvuln: 1 } });
  await openMemory(page);
  expect(await texts(page, 'ImmuneMemory')).toContain('Saldo: 70 Memori Imun');
});

const GAME_STATS = (page: Page) =>
  page.evaluate(() => {
    const s = window.__BD__!.play()!.debugState() as unknown as {
      stats: Record<string, number>;
      meta: Record<string, number>;
      hitInvulnMs: number;
    };
    return { stats: s.stats, meta: s.meta, hitInvulnMs: s.hitInvulnMs };
  });

test('bonus permanen berlaku di game: tanpa pembelian statistik dasar, dengan pembelian naik', async ({
  page,
}) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  const base = await GAME_STATS(page);
  expect(base.stats.fireIntervalMs).toBeCloseTo(250);
  expect(base.stats.moveSpeed).toBeCloseTo(150);
  expect(base.stats.dashCooldownMs).toBeCloseTo(800);
  expect(base.stats.magnetRadius).toBeCloseTo(40);
  expect(base.hitInvulnMs).toBe(1000);
  expect(Object.values(base.meta).every((v) => v === 0)).toBe(true);

  await patchSave(page, {
    perks: { fireRate: 5, moveSpeed: 5, dashCooldown: 5, magnet: 3, hitInvuln: 5 },
  });
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  const max = await GAME_STATS(page);
  expect(max.stats.fireIntervalMs).toBeCloseTo(250 / 1.15);
  expect(max.stats.moveSpeed).toBeCloseTo(150 * 1.15);
  expect(max.stats.dashCooldownMs).toBeCloseTo(800 * 0.85);
  expect(max.stats.magnetRadius).toBeCloseTo(40 * 1.15);
  expect(max.hitInvulnMs).toBeCloseTo(1150);
  // Jangan ada yang melewati +15% (GDD §3.11).
  for (const v of Object.values(max.meta)) expect(v).toBeLessThanOrEqual(0.15 + 1e-9);
});

test('save dengan tingkat melebihi batas tidak memberi lebih dari +15%', async ({ page }) => {
  await bootGame(page);
  await patchSave(page, { perks: { fireRate: 999, moveSpeed: 999 } });
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  const { stats } = await GAME_STATS(page);
  expect(stats.fireIntervalMs).toBeCloseTo(250 / 1.15);
  expect(stats.moveSpeed).toBeCloseTo(150 * 1.15);
});

interface ResultView {
  score: number;
  memory: { earned: number; total: number };
}

const resultOf = (page: Page): Promise<ResultView> =>
  page.evaluate(
    () =>
      (window.__BD__!.game.scene.getScene('Result') as unknown as { result: ResultView }).result,
  );

test('Memori didapat dari skor + bonus menang pertama; tidak ada bonus di kemenangan berikutnya', async ({
  page,
}) => {
  // Memainkan dua stage penuh; mendekati batas 30 detik bawaan saat komputer sibuk.
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  await skipWavesUntil(page, () =>
    page.evaluate(() => window.__BD__!.activeScenes().includes('Result')),
  );
  const first = await resultOf(page);
  expect(first.score).toBeGreaterThan(0);
  expect(first.memory.earned).toBe(Math.floor(first.score / 100) + 40);
  expect(first.memory.total).toBe(first.memory.earned);
  await expect.poll(() => readSave(page)).toMatchObject({ immuneMemory: first.memory.total });
  expect(await texts(page, 'Result')).toContain(
    `+${first.memory.earned} Memori Imun (saldo ${first.memory.total})`,
  );

  // Menang lagi di stage yang sama: tanpa bonus pertama kali.
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  await skipWavesUntil(page, () =>
    page.evaluate(() => window.__BD__!.activeScenes().includes('Result')),
  );
  const second = await resultOf(page);
  expect(second.memory.earned).toBe(Math.floor(second.score / 100));
  expect(second.memory.total).toBe(first.memory.total + second.memory.earned);
  await expect.poll(() => readSave(page)).toMatchObject({ immuneMemory: second.memory.total });
  expect(errors).toEqual([]);
});

test('kalah tetap mendapat separuh Memori dan tanpa bonus menang pertama', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawn('bacil', 20);
    g.debugKillAll();
    g.endRun(false);
  });
  await waitForScene(page, 'Result');
  const r = await resultOf(page);
  expect(r.score).toBeGreaterThan(0);
  expect(r.memory.earned).toBe(Math.floor((r.score * 0.5) / 100));
  expect((await readSave(page)).immuneMemory).toBe(r.memory.earned);
});

test('peta menampilkan saldo Memori Imun', async ({ page }) => {
  await bootGame(page);
  await patchSave(page, { immuneMemory: 55 });
  await page.evaluate(() => window.__BD__!.goto('WorldMap'));
  await waitForScene(page, 'WorldMap');
  expect(await texts(page, 'WorldMap')).toContain('Memori Imun: 55 (belanja di menu utama)');
});
