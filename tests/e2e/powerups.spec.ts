import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, waitForScene, waitGameMs } from './helpers';

/** Phase F batch 8: power-up sementara (Vitamin C, Antibodi, Demam). */

interface PowerState {
  powerups: { kind: string; leftMs: number }[];
  fireIntervalNow: number;
  shotsFired: number;
  feverAlpha: number;
  enemies: number;
  score: number;
  pickups: number;
  pickupPositions: { x: number; y: number; kind: string }[];
  player: { x: number; y: number };
  playerBulletVelocities: { x: number; y: number }[];
  enemyPositions: { x: number; y: number }[];
}

const state = (page: Page): Promise<PowerState> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as PowerState);

const start = async (page: Page, stage = '1-1'): Promise<void> => {
  await page.evaluate((s) => window.__BD__!.goto('Game', { stageId: s }), stage);
  await waitForScene(page, 'Game');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(true);
    g.debugKillAll();
  });
};

const kinds = (s: PowerState): string[] => s.powerups.map((p) => p.kind);

const KINDS = ['vitaminC', 'antibody', 'fever'] as const;

for (const kind of KINDS) {
  test(`mengambil ${kind}: aktif ±8 detik, banner dan bilah HUD muncul`, async ({ page }) => {
    const errors = collectErrors(page);
    await bootGame(page);
    await page.evaluate(() => {
      const bus = window.__BD__!.game.registry.get('events') as {
        on(e: string, fn: (t: string) => void): void;
      };
      const log: string[] = [];
      (window as unknown as { __banners: string[] }).__banners = log;
      bus.on('hud:banner', (t) => log.push(t));
    });
    await start(page);
    expect(kinds(await state(page))).toEqual([]);

    await page.evaluate((k) => window.__BD__!.play()!.debugSpawnPickup(k), kind);
    // Pemain mengambilnya lewat magnet/overlap.
    await expect.poll(async () => kinds(await state(page))).toEqual([kind]);
    const s = await state(page);
    expect(s.powerups[0]!.leftMs).toBeLessThanOrEqual(8000);
    expect(s.powerups[0]!.leftMs).toBeGreaterThan(7000);
    expect(s.pickups).toBe(0); // pickup-nya habis terpakai

    const names = { vitaminC: 'VITAMIN C', antibody: 'ANTIBODI', fever: 'DEMAM' };
    const banners = await page.evaluate(
      () => (window as unknown as { __banners: string[] }).__banners,
    );
    expect(banners).toContain(names[kind]);

    // Bilah dan nama di HUD terlihat.
    const hud = await page.evaluate(() => {
      const list = window.__BD__!.game.scene.getScene('HUD')!.children.list as unknown as {
        type: string;
        text?: string;
        visible: boolean;
      }[];
      return list.filter((n) => n.type === 'Text' && n.visible).map((n) => n.text);
    });
    expect(hud).toContain(names[kind]);
    expect(errors).toEqual([]);
  });
}

test('mengambil yang sama lagi menyegarkan waktunya, tidak menumpuk', async ({ page }) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('fever'));
  await waitGameMs(page, 1500);
  const before = (await state(page)).powerups[0]!.leftMs;
  expect(before).toBeLessThan(6800);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('fever'));
  const after = await state(page);
  expect(after.powerups).toHaveLength(1);
  expect(after.powerups[0]!.leftMs).toBeGreaterThan(7500);
  expect(after.powerups[0]!.leftMs).toBeLessThanOrEqual(8000); // bukan 8000 + sisa
});

test('ketiganya bisa aktif bersamaan, masing-masing dengan sisa waktunya', async ({ page }) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    for (const k of ['vitaminC', 'antibody', 'fever']) g.debugActivatePowerUp(k);
  });
  expect(kinds(await state(page))).toEqual(['vitaminC', 'antibody', 'fever']);
});

test('Vitamin C: tembakan 1,5 kali lebih sering selama aktif, lalu kembali normal', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await bootGame(page);
  await start(page);
  const fire = (on: boolean) =>
    page.evaluate(
      (f) =>
        window
          .__BD__!.play()!
          .debugSetVirtualInput(f ? { moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: true } : null),
      on,
    );
  const shotsIn = async (ms: number): Promise<number> => {
    const before = (await state(page)).shotsFired;
    await fire(true);
    await waitGameMs(page, ms);
    await fire(false);
    return (await state(page)).shotsFired - before;
  };

  expect((await state(page)).fireIntervalNow).toBeCloseTo(250);
  const normal = await shotsIn(2000);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('vitaminC'));
  expect((await state(page)).fireIntervalNow).toBeCloseTo(250 / 1.5);
  const boosted = await shotsIn(2000);
  // 2 detik / 250 ms = ±8 tembakan; dengan 1,5x = ±12.
  expect(normal).toBeGreaterThanOrEqual(7);
  expect(boosted / normal).toBeGreaterThan(1.3);
  expect(boosted / normal).toBeLessThan(1.7);

  // Setelah 8 detik sejak diambil, laju kembali normal.
  await expect.poll(async () => (await state(page)).powerups.length, { timeout: 15_000 }).toBe(0);
  expect((await state(page)).fireIntervalNow).toBeCloseTo(250);
});

test('Antibodi: peluru membelok ke musuh; tanpa Antibodi peluru lurus', async ({ page }) => {
  await bootGame(page);
  await start(page);
  // Musuh di kanan pemain; tembakan miring 40 derajat dari arah musuh.
  const setup = (powerUp: boolean) =>
    page.evaluate((withPower) => {
      const g = window.__BD__!.play()!;
      g.debugKillAll();
      g.debugTeleportPlayer(300, 180);
      g.debugSpawnAt('influenza', 400, 180);
      if (withPower) g.debugActivatePowerUp('antibody');
      const a = (40 * Math.PI) / 180;
      g.debugFireBullet(Math.cos(a), Math.sin(a));
    }, powerUp);
  const angleError = async (): Promise<number> => {
    await waitGameMs(page, 120);
    const s = await state(page);
    const v = s.playerBulletVelocities[0]!;
    const e = s.enemyPositions[0]!;
    // Sudut peluru dibanding sudut dari pemain ke musuh (mendekati; peluru baru bergerak sedikit).
    const want = Math.atan2(e.y - s.player.y, e.x - s.player.x);
    return Math.abs(((Math.atan2(v.y, v.x) - want) * 180) / Math.PI);
  };

  await setup(false);
  const straight = await angleError();
  expect(straight).toBeGreaterThan(35); // tetap miring (musuh bergerak sedikit)

  await page.evaluate(() => window.__BD__!.play()!.debugKillAll());
  await setup(true);
  const homing = await angleError();
  expect(homing).toBeLessThan(straight - 12); // membelok jelas ke arah musuh
});

test('Antibodi: dua tembakan miring mengenai dan mematikan musuh; tanpa Antibodi melenceng', async ({
  page,
}) => {
  await bootGame(page);
  await start(page);
  const volley = (withPower: boolean) =>
    page.evaluate((power) => {
      const g = window.__BD__!.play()!;
      g.debugKillAll();
      g.debugTeleportPlayer(300, 180);
      g.debugSpawnAt('bacil', 380, 180); // hp 2: butuh dua granula
      if (power) g.debugActivatePowerUp('antibody');
      // 20 derajat ke atas dan ke bawah dari arah musuh: lateral ±29 px di jarak 80, di luar jari-jari.
      for (const deg of [20, -20]) {
        const a = (deg * Math.PI) / 180;
        g.debugFireBullet(Math.cos(a), Math.sin(a));
      }
    }, withPower);

  await volley(false);
  await waitGameMs(page, 700);
  expect((await state(page)).enemies).toBe(1); // keduanya melenceng

  await volley(true);
  await expect.poll(async () => (await state(page)).enemies, { timeout: 4000 }).toBe(0);
});

test('Demam: musuh di dalam aura terluka berkala dan mati; yang di luar tidak', async ({
  page,
}) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugTeleportPlayer(300, 180);
    g.debugSpawnAt('bacil', 330, 180); // jarak 30: di dalam radius 46 (hp 2)
    g.debugSpawnAt('bacil', 300, 300); // jarak 120: di luar
    g.debugActivatePowerUp('fever');
  });
  // Denyut pertama segera (hp 2 -> 1), kedua 450 ms kemudian (mati).
  await expect.poll(async () => (await state(page)).enemies, { timeout: 3000 }).toBe(1);
  const s = await state(page);
  expect(s.score).toBeGreaterThan(0); // kematian lewat aura tetap menghitung skor
  // Musuh yang tersisa adalah yang jauh (masih jauh dari aura sesaat setelah itu).
  expect(s.enemyPositions).toHaveLength(1);
});

test('Demam: aura berhenti melukai setelah power-up habis', async ({ page }) => {
  test.setTimeout(60_000);
  await bootGame(page);
  await start(page);
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugTeleportPlayer(300, 180);
    g.debugActivatePowerUp('fever');
  });
  await expect.poll(async () => (await state(page)).powerups.length, { timeout: 15_000 }).toBe(0);
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugKillAll(); // musuh alami yang menumpuk selama menunggu
    g.debugSpawnAt('bacil', 320, 180); // di dalam radius lama (hp 2)
  });
  // Aura yang masih aktif akan mematikannya dalam ±0,9 detik; gelombang alami di tepi layar diabaikan.
  await waitGameMs(page, 1800);
  const s = await state(page);
  const near = s.enemyPositions.filter((e) => Math.hypot(e.x - 300, e.y - 180) < 60);
  expect(near).toHaveLength(1);
  expect(s.feverAlpha).toBe(0);
});

test('"Kurangi kilatan": cincin Demam tidak berkedip di 2 detik terakhir', async ({ page }) => {
  test.setTimeout(60_000);
  await bootGame(page);
  await page.evaluate(async () => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { settings: { reduceFlashes: boolean } }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.settings.reduceFlashes = true;
    });
  });
  await start(page);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('fever'));
  // Menunggu masuk 2 detik terakhir, lalu mencuplik alpha selama 1,2 detik game.
  await expect
    .poll(async () => (await state(page)).powerups[0]?.leftMs ?? 0, { timeout: 15_000 })
    .toBeLessThan(1900);
  const samples = await page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const out: number[] = [];
        const timer = setInterval(() => {
          const s = window.__BD__!.play()!.debugState() as unknown as {
            feverAlpha: number;
            powerups: { leftMs: number }[];
          };
          if (s.powerups.length > 0) out.push(Math.round(s.feverAlpha * 1000) / 1000);
          if (out.length >= 40 || s.powerups.length === 0) {
            clearInterval(timer);
            resolve(out);
          }
        }, 30);
      }),
  );
  expect(samples.length).toBeGreaterThan(5);
  expect(new Set(samples).size).toBe(1); // redup tetap, tidak berkedip
});

test('power-up berhenti saat game dijeda (jam game, bukan jam dinding)', async ({ page }) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('antibody'));
  await waitGameMs(page, 500);
  const before = (await state(page)).powerups[0]!.leftMs;
  await page.evaluate(() => window.__BD__!.play()!.debugPress('pause'));
  await waitForScene(page, 'Pause');
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape'); // lanjutkan
  await expect
    .poll(() => page.evaluate(() => window.__BD__!.activeScenes().includes('Pause')))
    .toBe(false);
  const after = (await state(page)).powerups[0]!.leftMs;
  // Selama jeda 2,5 detik dinding, sisa waktu hanya berkurang sedikit (frame sebelum/sesudah jeda).
  expect(before - after).toBeLessThan(600);
  expect(before - after).toBeGreaterThanOrEqual(0);
});

test('musuh menjatuhkan power-up (drop acak berbenih, deterministik per stage)', async ({
  page,
}) => {
  await bootGame(page);
  await start(page);
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawn('influenza', 60);
    g.debugKillAll();
  });
  const s = await state(page);
  const dropped = new Set(s.pickupPositions.map((p) => p.kind));
  const timed = ['vitaminC', 'antibody', 'fever'].filter((k) => dropped.has(k));
  expect(timed.length, `jenis yang jatuh: ${[...dropped].join(',')}`).toBeGreaterThanOrEqual(1);
});

test('power-up di bahasa Inggris: banner dan label HUD', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(async () => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { settings: { language: string } }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.settings.language = 'en';
    });
  });
  await start(page);
  await page.evaluate(() => window.__BD__!.play()!.debugActivatePowerUp('antibody'));
  const hud = await page.evaluate(() => {
    const list = window.__BD__!.game.scene.getScene('HUD')!.children.list as unknown as {
      type: string;
      text?: string;
      visible: boolean;
      getBounds(): { right: number };
    }[];
    return list
      .filter((n) => n.type === 'Text' && n.visible)
      .map((n) => ({ text: n.text, right: n.getBounds().right }));
  });
  const label = hud.find((h) => h.text === 'ANTIBODY');
  expect(label).toBeTruthy();
  expect(label!.right).toBeLessThan(640);
});

for (const [kind, texture] of [
  ['vitaminC', 'pickup_vitamin_c'],
  ['antibody', 'pickup_antibody'],
  ['fever', 'pickup_fever'],
] as const) {
  test(`${kind} memakai sprite finalnya sendiri, beranimasi, tanpa warna pengganti`, async ({
    page,
  }) => {
    await bootGame(page);
    await start(page);
    const info = await page.evaluate((k) => {
      const game = window.__BD__!.game;
      const g = window.__BD__!.play()!;
      g.debugTeleportPlayer(100, 100);
      g.debugSpawnPickup(k);
      const scene = game.scene.getScene('Game') as unknown as {
        pickups: {
          getChildren(): {
            active: boolean;
            texture: { key: string };
            isTinted: boolean;
            anims: { currentAnim: { key: string } | null };
          }[];
        };
      };
      const item = scene.pickups.getChildren().find((c) => c.active)!;
      return {
        texture: item.texture.key,
        tinted: item.isTinted,
        anim: item.anims.currentAnim?.key ?? null,
      };
    }, kind);
    expect(info).toEqual({ texture, tinted: false, anim: `${texture}_idle` });
  });
}
