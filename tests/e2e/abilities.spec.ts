import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, waitForScene, waitGameMs } from './helpers';

/** Kemampuan aktif sel (tombol Q): NET Trap (Neutrofil) dan Fagositosis (Makrofag). */

interface AbilityState {
  hp: number;
  maxHp: number;
  score: number;
  enemies: number;
  abilityId: string | null;
  abilityReady: number;
  enemyPositions: { x: number; y: number }[];
  enemySlowed: boolean[];
  enemySpeeds: number[];
  elapsedMs: number;
}

const state = (page: Page): Promise<AbilityState> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as AbilityState);

const start = async (page: Page, character: string): Promise<void> => {
  await page.evaluate(
    (c) => window.__BD__!.goto('Game', { stageId: '1-1', characterId: c }),
    character,
  );
  await waitForScene(page, 'Game');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(true);
    g.debugKillAll();
    g.debugTeleportPlayer(300, 180);
    // Membidik ke kanan tanpa menembak.
    g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: false });
  });
};

const press = (page: Page) => page.evaluate(() => window.__BD__!.play()!.debugPress('ability'));

/** Indeks musuh yang paling dekat dengan titik (x, y). */
const nearest = (s: AbilityState, x: number, y: number): number =>
  s.enemyPositions.reduce(
    (best, p, i) =>
      Math.hypot(p.x - x, p.y - y) <
      Math.hypot(s.enemyPositions[best]!.x - x, s.enemyPositions[best]!.y - y)
        ? i
        : best,
    0,
  );

test('NET Trap: musuh dalam radius melambat ke 30%, yang di luar tidak; lalu berakhir dan menunggu jeda', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await bootGame(page);
  await start(page, 'neutrophil');
  expect((await state(page)).abilityId).toBe('net');
  expect((await state(page)).abilityReady).toBe(1);

  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('bacil', 350, 180); // jarak 50: di dalam radius 70
    g.debugSpawnAt('bacil', 300, 290); // jarak 110: di luar
  });
  const pressedAt = await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    const now = (g.debugState() as unknown as { elapsedMs: number }).elapsedMs;
    g.debugPress('ability');
    return now;
  });
  await waitGameMs(page, 120);
  const s = await state(page);
  const inside = nearest(s, 345, 180);
  const outside = nearest(s, 300, 290);
  expect(inside).not.toBe(outside);
  expect(s.enemySlowed[inside]).toBe(true);
  expect(s.enemySlowed[outside]).toBe(false);
  expect(s.enemySpeeds[inside]!).toBeLessThanOrEqual(20); // 45 x 0,3 = 13,5
  expect(s.enemySpeeds[outside]!).toBeGreaterThanOrEqual(40);
  expect(s.abilityReady).toBeLessThan(0.1);

  // Dipakai lagi saat jeda berjalan: diabaikan (musuh baru di dalam radius tidak melambat).
  await page.evaluate(() => window.__BD__!.play()!.debugSpawnAt('bacil', 260, 180));
  await press(page);
  await waitGameMs(page, 120);
  const again = await state(page);
  expect(again.enemySlowed[nearest(again, 262, 180)]).toBe(false);

  // Perlambatan habis setelah 3 detik; kemampuan siap lagi setelah 10 detik.
  await waitGameMs(page, 3200);
  const later = await state(page);
  expect(later.enemySlowed.some(Boolean)).toBe(false);
  // Dibandingkan dengan jam game pada cuplikan yang sama: saat mesin tersendat, game bisa maju
  // jauh lebih lama daripada yang ditunggu.
  expect(later.abilityReady).toBeCloseTo(Math.min(1, (later.elapsedMs - pressedAt) / 10_000), 1);
  await waitGameMs(page, 7000);
  expect((await state(page)).abilityReady).toBe(1);
  expect(errors).toEqual([]);
});

test('Fagositosis: menelan musuh kecil di depan (maks 3), memulihkan 1 hati, dan menghitung skor', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await start(page, 'macrophage');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(false);
    g.debugDamagePlayer(1);
    g.debugSetInvincible(true); // tidak terkena lagi selama uji
  });
  const bus = await page.evaluate(() => {
    const events = window.__BD__!.game.registry.get('events') as {
      on(e: string, fn: (ready: number, id: string) => void): void;
    };
    const w = window as unknown as { __abilityHud: [number, string][] };
    w.__abilityHud = [];
    events.on('hud:ability', (ready, id) => w.__abilityHud.push([ready, id]));
    return true;
  });
  expect(bus).toBe(true);
  expect((await state(page)).hp).toBe(3);
  expect((await state(page)).abilityId).toBe('phagocytosis');

  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('coccus', 340, 180); // di depan, edible
    g.debugSpawnAt('coccus', 336, 172); // di depan, edible
    g.debugSpawnAt('bacil', 344, 190); // di depan, HP 2 -> edible
    g.debugSpawnAt('influenza', 338, 184); // di depan tetapi penembak: tidak boleh
    g.debugSpawnAt('coccus', 260, 180); // di belakang
    g.debugSpawnAt('bacil', 420, 180); // di depan tetapi terlalu jauh
  });
  const before = await state(page);
  await press(page);
  await expect.poll(async () => (await state(page)).enemies).toBe(before.enemies - 3);
  const after = await state(page);
  expect(after.hp).toBe(4); // 3 ditelan >= 2: pulih 1 hati
  expect(after.score).toBeGreaterThan(before.score);
  expect(after.abilityReady).toBeLessThan(0.3);
  // Yang tersisa: penembak, yang di belakang, dan yang jauh.
  const left = after.enemyPositions.filter((p) => Math.hypot(p.x - 300, p.y - 180) < 130);
  expect(left.length).toBeGreaterThanOrEqual(3);

  const hud = await page.evaluate(
    () => (window as unknown as { __abilityHud: [number, string][] }).__abilityHud,
  );
  expect(hud.length).toBeGreaterThan(0);
  expect(hud.every(([, id]) => id === 'phagocytosis')).toBe(true);
  expect(Math.min(...hud.map(([r]) => r))).toBeLessThan(0.3); // HUD ikut mengosong saat dipakai
  expect(errors).toEqual([]);
});

test('Fagositosis: hanya satu musuh ditelan = tanpa pemulihan', async ({ page }) => {
  await bootGame(page);
  await start(page, 'macrophage');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(false);
    g.debugDamagePlayer(1);
    g.debugSetInvincible(true);
    g.debugSpawnAt('coccus', 340, 180);
  });
  const before = await state(page);
  await press(page);
  await expect.poll(async () => (await state(page)).enemies).toBe(before.enemies - 1);
  expect((await state(page)).hp).toBe(3);
});

test('Fagositosis: tanpa mangsa kemampuan tidak terpakai (jeda tidak berjalan)', async ({
  page,
}) => {
  await bootGame(page);
  await start(page, 'macrophage');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('coccus', 260, 180); // hanya di belakang
    g.debugSpawnAt('influenza', 340, 180); // penembak: tidak boleh ditelan
  });
  await press(page);
  await waitGameMs(page, 200);
  const s = await state(page);
  expect(s.abilityReady).toBe(1);
  expect(s.hp).toBe(4); // tidak ada pemulihan yang menimpa HP penuh
});

test('hati penuh: pemulihan Fagositosis tidak melebihi hati maksimum', async ({ page }) => {
  await bootGame(page);
  await start(page, 'macrophage');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('coccus', 340, 180);
    g.debugSpawnAt('coccus', 336, 172);
  });
  const before = await state(page);
  await press(page);
  await expect.poll(async () => (await state(page)).enemies).toBe(before.enemies - 2);
  expect((await state(page)).hp).toBe(4);
});

test('sel dengan id asing jatuh ke Neutrofil (NET Trap), Q tidak crash', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await start(page, 'hantu');
  await press(page);
  await waitGameMs(page, 100);
  expect((await state(page)).abilityId).toBe('net');
  expect(errors).toEqual([]);
});
