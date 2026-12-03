import { expect, test, type Page } from '@playwright/test';
import { bootGame, waitForScene } from './helpers';

/** Aksesibilitas: kedip kena tembak (musuh & boss) maksimal 3/detik; halus bila diminta. */

const SAMPLE_MS = 3000;

async function start(page: Page, calm: boolean, data: object): Promise<void> {
  await bootGame(page);
  await page.evaluate(
    ([on, d]) => {
      const save = window.__BD__!.game.registry.get('saveManager') as {
        current: { settings: { reduceFlashes: boolean } };
      };
      save.current.settings.reduceFlashes = on as boolean;
      window.__BD__!.goto('Game', d as object);
    },
    [calm, data] as const,
  );
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
}

/**
 * Menembaki satu target terus-menerus dengan senjata asli, sambil mengamati tint tiap frame.
 * Pemain dipindah tiap frame ke sisi dalam arena agar peluru tidak lahir di dalam dinding.
 */
const shootAndWatch = (page: Page, texture: string) =>
  page.evaluate(
    async ([key, ms]) => {
      type Target = {
        texture?: { key: string };
        active: boolean;
        x: number;
        y: number;
        hp?: number;
        tintTopLeft: number;
        tintMode: number;
      };
      const play = window.__BD__!.play()!;
      const scene = window.__BD__!.game.scene.getScene('Game')!;
      const find = (): Target | undefined => {
        const flat = (scene.children.list as unknown as Target[]).filter((c) => c.active);
        return flat.find((c) => c.texture?.key === key);
      };
      const target = find()!;
      // Musuh biasa mati dalam beberapa peluru: HP dinaikkan agar bisa diamati lama.
      if (target.hp !== undefined) target.hp = 999;
      const bossHp = () => (play.debugState().boss as { hp: number } | null)?.hp ?? 0;
      const hpNow = () => target.hp ?? bossHp();
      const hp0 = hpNow();
      const onsets: number[] = [];
      const looks = new Set<string>();
      let tinted = false;
      const t0 = performance.now();
      // Lama pengamatan memakai jam game: saat mesin tersendat, peluru yang kena tetap cukup.
      // Waktu kedip tetap jam dinding, sebab batas 3 per detik menyangkut mata pemain.
      const gameMs = () => (play.debugState() as unknown as { elapsedMs: number }).elapsedMs;
      const g0 = gameMs();
      await new Promise<void>((done) => {
        const tick = () => {
          const t = performance.now() - t0;
          const side = target.x < 320 ? 1 : -1;
          play.debugTeleportPlayer(target.x + side * 110, target.y);
          play.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: -side, aimY: 0, fire: true });
          const now = target.tintMode !== 0 || target.tintTopLeft !== 0xffffff;
          if (now) looks.add(`${target.tintMode}:${target.tintTopLeft.toString(16)}`);
          if (now && !tinted) onsets.push(Math.round(t));
          tinted = now;
          if (gameMs() - g0 < (ms as number)) requestAnimationFrame(tick);
          else done();
        };
        tick();
      });
      return { hits: hp0 - hpNow(), onsets, looks: [...looks] };
    },
    [texture, SAMPLE_MS] as const,
  );

const maxPerSecond = (onsets: number[]): number =>
  Math.max(0, ...onsets.map((a) => onsets.filter((b) => b >= a && b < a + 1000).length));

/** Mode FILL putih = kedip penuh; mode MULTIPLY abu-abu = menggelap sebentar. */
const WHITE = /^[1-9]\d*:ffffff$/;
const DARKEN = '0:9a9a9a';

for (const calm of [false, true]) {
  const label = calm ? '"Kurangi kilatan": hanya menggelap' : 'kedip putih maksimal 3 per detik';

  test(`musuh ditembak terus - ${label}`, async ({ page }) => {
    await start(page, calm, { stageId: '1-1' });
    await page.evaluate(() => {
      const p = window.__BD__!.play()!;
      p.debugKillAll();
      p.debugSpawn('bacil', 1);
    });
    await expect
      .poll(() =>
        page.evaluate(
          () => (window.__BD__!.play()!.debugState() as unknown as { enemies: number }).enemies,
        ),
      )
      .toBeGreaterThan(0);
    const seen = await shootAndWatch(page, 'enemy_bacil');
    check(seen, calm);
  });

  test(`boss ditembak terus - ${label}`, async ({ page }) => {
    await start(page, calm, { stageId: '1-3', startAtBoss: true });
    await page.waitForFunction(
      () =>
        (window.__BD__!.play()!.debugState() as unknown as { boss: { mode: string } | null }).boss
          ?.mode === 'fight',
    );
    const seen = await shootAndWatch(page, 'boss_sepsis');
    check(seen, calm);
  });
}

function check(seen: { hits: number; onsets: number[]; looks: string[] }, calm: boolean): void {
  console.log(`kena ${seen.hits}, kedip ${seen.onsets} (${seen.looks})`);
  // Peluru jauh lebih sering daripada kedip, jadi pembatasnya memang teruji.
  expect(seen.hits).toBeGreaterThan(8);
  expect(seen.onsets.length).toBeGreaterThan(3);
  expect(maxPerSecond(seen.onsets)).toBeLessThanOrEqual(3);
  expect(seen.looks).toHaveLength(1);
  if (calm) expect(seen.looks[0]).toBe(DARKEN);
  else expect(seen.looks[0]).toMatch(WHITE);
}
