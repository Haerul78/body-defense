import { expect, test, type Page } from '@playwright/test';
import {
  activeScenes,
  bootGame,
  clickButton,
  collectErrors,
  skipWavesUntil,
  waitForScene,
  waitGameMs,
} from './helpers';

/** Phase E: boss Koloni Sepsis + arus darah, termasuk regresi bug boss versi Java. */

interface BossState {
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  phase: number;
  mode: string;
}
interface State {
  hp: number;
  shield: boolean;
  ended: boolean;
  wave: number;
  enemies: number;
  pending: number;
  enemyBullets: number;
  player: { x: number; y: number };
  boss: BossState | null;
  current: { phase: string; vx: number };
  elapsedMs: number;
}

const state = (page: Page): Promise<State> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as State);

async function startStage(page: Page, stageId: string, extra: object = {}): Promise<void> {
  await bootGame(page);
  await page.evaluate(([id, x]) => window.__BD__!.goto('Game', { stageId: id, ...(x as object) }), [
    stageId,
    extra,
  ] as const);
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
}

async function startBoss(page: Page): Promise<void> {
  await startStage(page, '1-3', { startAtBoss: true });
  await expect.poll(async () => (await state(page)).boss?.mode, { timeout: 8000 }).toBe('fight');
}

test('tombol dev "Tes Boss" langsung ke boss 1-3', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await clickButton(page, 'Title', 'Tes Boss');
  await waitForScene(page, 'Game');
  await expect.poll(async () => (await state(page)).boss?.maxHp, { timeout: 8000 }).toBe(120);
  expect((await state(page)).wave).toBe(0);
  expect(errors).toEqual([]);
});

test('sprite final: animasi mengikuti keadaan boss dan death tidak tertimpa idle', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const sprite = () =>
    page.evaluate(() => {
      const scene = window.__BD__!.game.scene.getScene('Game')!;
      const boss = scene.children.list.find(
        (c) => (c as { texture?: { key: string } }).texture?.key === 'boss_sepsis',
      ) as unknown as {
        width: number;
        anims: { currentAnim: { key: string } | null };
      };
      return { width: boss.width, anim: boss.anims.currentAnim?.key ?? null };
    });
  await startStage(page, '1-3', { startAtBoss: true });
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  await expect.poll(async () => (await sprite()).anim).toBe('boss_sepsis_spawn');
  expect((await sprite()).width).toBe(96);
  // Setelah spawn selesai tetapi intro belum, boss bernapas (tidak membeku).
  await expect
    .poll(async () => (await sprite()).anim, { intervals: [100] })
    .toBe('boss_sepsis_idle');
  expect((await state(page)).boss!.mode).toBe('intro');
  await expect.poll(async () => (await sprite()).anim).toBe('boss_sepsis_move');

  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  expect((await sprite()).anim).toBe('boss_sepsis_transition');
  await expect.poll(async () => (await state(page)).boss!.mode, { timeout: 5000 }).toBe('fight');
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  await expect.poll(async () => (await state(page)).boss!.mode, { timeout: 5000 }).toBe('fight');
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  await page.waitForTimeout(1300);
  expect((await sprite()).anim).toBe('boss_sepsis_death');
  expect(errors).toEqual([]);
});

test('satu peluru = tepat satu damage (regresi: damage boss ganda)', async ({ page }) => {
  await startBoss(page);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  const before = (await state(page)).boss!.hp;
  await page.evaluate(() => window.__BD__!.play()!.debugShootBoss());
  await expect.poll(async () => (await state(page)).boss!.hp).toBe(before - 1);
  await page.waitForTimeout(500);
  expect((await state(page)).boss!.hp).toBe(before - 1);
});

test('menembak dengan senjata biasa mengurangi HP boss', async ({ page }) => {
  await startBoss(page);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    const s = p.debugState() as unknown as State;
    p.debugTeleportPlayer(s.boss!.x - 120, s.boss!.y);
    p.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: true });
  });
  await expect.poll(async () => (await state(page)).boss!.hp, { timeout: 8000 }).toBeLessThan(118);
});

test('menyentuh boss = 1 hati, perisai menyerap (regresi: mati instan)', async ({ page }) => {
  await startBoss(page);
  const touch = () =>
    page.evaluate(() => {
      const p = window.__BD__!.play()!;
      const s = p.debugState() as unknown as State;
      p.debugTeleportPlayer(s.boss!.x, s.boss!.y);
    });
  await touch();
  await expect.poll(async () => (await state(page)).hp).toBe(2);
  expect((await state(page)).ended).toBe(false);

  // Dengan perisai: kontak berikutnya hanya menghabiskan perisai. Selama persiapan pemain
  // dibuat kebal agar serangan boss tidak ikut campur (di browser lambat pemain bisa kalah).
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugTeleportPlayer(60, 60);
  });
  await waitGameMs(page, 1100);
  await page.evaluate(() => window.__BD__!.play()!.debugSpawnPickup('barbel'));
  await expect.poll(async () => (await state(page)).shield, { timeout: 4000 }).toBe(true);
  const hp = (await state(page)).hp;
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(false));
  await touch();
  await expect.poll(async () => (await state(page)).shield).toBe(false);
  expect((await state(page)).hp).toBe(hp);
});

test('tiga fase berurutan; menang menghentikan semuanya dan menyimpan progres', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startBoss(page);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  for (const [phase, hp] of [
    [2, 80],
    [3, 40],
  ] as const) {
    // Dalam satu panggilan: dua panggilan terpisah bisa berjarak lebih lama dari masa transisi.
    const hit = await page.evaluate(() => {
      const p = window.__BD__!.play()!;
      const first = p.debugDamageBoss(999);
      const s = p.debugState() as unknown as State;
      return { first, s, second: p.debugDamageBoss(999) };
    });
    expect(hit.first).toBe('phase');
    expect([hit.s.boss!.phase, hit.s.boss!.hp, hit.s.boss!.mode]).toEqual([
      phase,
      hp,
      'transition',
    ]);
    // Kebal selama transisi, dan peluru musuh dibersihkan.
    expect(hit.second).toBe('ignored');
    expect(hit.s.enemyBullets).toBe(0);
    await expect.poll(async () => (await state(page)).boss!.mode, { timeout: 5000 }).toBe('fight');
    // Pola fase berjalan: cincin peluru muncul.
    await expect
      .poll(async () => (await state(page)).enemyBullets, { timeout: 15000 })
      .toBeGreaterThanOrEqual(8);
  }
  const final = await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    const r = p.debugDamageBoss(999);
    const s = p.debugState() as unknown as State;
    return { r, ended: s.ended, enemyBullets: s.enemyBullets, enemies: s.enemies };
  });
  expect(final).toEqual({ r: 'dead', ended: true, enemyBullets: 0, enemies: 0 });
  await waitForScene(page, 'Result');
  expect(await activeScenes(page)).toEqual(['Result']);
  const progress = await page.evaluate(() => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      current: { progress: Record<string, { cleared: boolean }>; codex: string[] };
    };
    return { cleared: save.current.progress['1-3']?.cleared, codex: save.current.codex };
  });
  expect(progress.cleared).toBe(true);
  expect(progress.codex).toContain('sepsis');
  expect(errors).toEqual([]);
});

test('stage 1-3 memunculkan boss setelah wave terakhir, bukan langsung menang', async ({
  page,
}) => {
  await startStage(page, '1-3');
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  // Upgrade terakhir muncul saat intro boss; tunggu sampai boss benar-benar bertarung.
  await skipWavesUntil(page, () =>
    page.evaluate(() => {
      const s = window.__BD__!.play()?.debugState() as unknown as State | undefined;
      return s?.boss?.mode === 'fight' || s?.ended === true;
    }),
  );
  const s = await state(page);
  expect(s.ended).toBe(false);
  expect(s.boss).not.toBeNull();
  expect(s.wave).toBe(4);
});

test('arus darah: peringatan dulu, lalu mendorong pemain searah aliran', async ({ page }) => {
  const errors = collectErrors(page);
  await startStage(page, '1-2');
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugSetCurrentTime(0);
  });
  const calm = (await state(page)).player.x;
  await page.waitForTimeout(500);
  expect(Math.abs((await state(page)).player.x - calm)).toBeLessThanOrEqual(1);

  await page.evaluate(() => window.__BD__!.play()!.debugSetCurrentTime(7100));
  await expect.poll(async () => (await state(page)).current.phase).toBe('warning');
  expect((await state(page)).current.vx).toBe(0);

  await page.evaluate(() => window.__BD__!.play()!.debugSetCurrentTime(9000));
  await expect.poll(async () => (await state(page)).current.phase).toBe('surge');
  const a = await state(page);
  await waitGameMs(page, 1000);
  const b = await state(page);
  // 55 px/detik ke kanan tanpa input, diukur terhadap jam game.
  const speed = (b.player.x - a.player.x) / ((b.elapsedMs - a.elapsedMs) / 1000);
  expect(speed).toBeGreaterThan(45);
  expect(speed).toBeLessThan(65);
  expect(errors).toEqual([]);
});

test('stage 1-1 tidak punya arus', async ({ page }) => {
  await startStage(page, '1-1');
  await page.evaluate(() => window.__BD__!.play()!.debugSetCurrentTime(9000));
  await page.waitForTimeout(300);
  expect((await state(page)).current).toEqual({ phase: 'calm', vx: 0 });
});

test('mengulang pertarungan boss dari pause memulai dari awal tanpa error', async ({ page }) => {
  const errors = collectErrors(page);
  await startBoss(page);
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(5));
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await clickButton(page, 'Pause', 'Ulangi');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  const s = await state(page);
  expect(s.boss).toBeNull();
  expect(s.hp).toBe(3);
  expect(errors).toEqual([]);
});

test('pratinjau boss memuat 7 animasi dari art-source', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('AssetPreview', { boss: true }));
  await waitForScene(page, 'AssetPreview');
  await page.waitForFunction(() => window.__BD__?.spike?.textureLoaded === true);
  const anims = await page.evaluate(() => window.__BD__!.spike!.animations.map((a) => a.key));
  const tags = ['spawn', 'idle', 'move', 'telegraph', 'attack', 'transition', 'death'];
  expect(anims).toEqual(tags.map((t) => `preview_boss_sepsis_${t}`));
  expect(errors).toEqual([]);
});
