import { expect, test, type Page } from '@playwright/test';
import { bootGame, clickButton, collectErrors, waitForScene, waitGameMs } from './helpers';

/** Phase F batch 2: pemuatan audio serta pemicu SFX & musik. */

const PREVIEW = '/?audio=preview';

interface AudioSnapshot {
  music: string | null;
  log: string[];
}

const audio = (page: Page): Promise<AudioSnapshot> =>
  page.evaluate(() => {
    const a = window.__BD__!.game.registry.get('audio') as {
      currentMusic: string | null;
      log: string[];
    };
    return { music: a.currentMusic, log: [...a.log] };
  });

const played = (page: Page, key: string) =>
  expect.poll(async () => (await audio(page)).log, { timeout: 8000 }).toContain(key);

/** Lagu yang benar-benar sedang berbunyi di sound manager (setelah crossfade selesai). */
const playingMusic = (page: Page) =>
  page.evaluate(() =>
    (
      window.__BD__!.game.sound as unknown as { sounds: { key: string; isPlaying: boolean }[] }
    ).sounds
      .filter((s) => s.isPlaying && s.key.startsWith('music_'))
      .map((s) => s.key),
  );

/** Browser membuka kunci audio beberapa puluh ms setelah klik pertama; bunyi sebelum itu hilang. */
const audioUnlocked = (page: Page) =>
  page.waitForFunction(() => !(window.__BD__!.game.sound as unknown as { locked: boolean }).locked);

/** Klik pertama membuka kunci audio browser, sekaligus masuk ke stage lewat menu. */
async function enterStageByClicking(page: Page): Promise<void> {
  await clickButton(page, 'Title', 'Main');
  await waitForScene(page, 'CharacterSelect');
  await audioUnlocked(page);
  await clickButton(page, 'CharacterSelect', 'Neutrofil');
  await waitForScene(page, 'WorldMap');
  await clickButton(page, 'WorldMap', '1-1');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
}

/** URL file audio yang diminta browser selama halaman dimuat. */
function audioRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (/\.(ogg|m4a)(\?|$)/.test(r.url())) urls.push(new URL(r.url()).pathname);
  });
  return urls;
}

test('game biasa memuat audio final, satu format per bunyi, bukan dari art-source', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const requests = audioRequests(page);
  await bootGame(page);
  expect(requests).toHaveLength(29);
  expect(requests.every((u) => u.startsWith('/assets/audio/') && u.endsWith('.ogg'))).toBe(true);
  expect(await page.evaluate(() => window.__BD__!.game.cache.audio.getKeys().length)).toBe(29);
  expect(errors).toEqual([]);
});

test('mode pratinjau memuat audio dari art-source', async ({ page }) => {
  const requests = audioRequests(page);
  await bootGame(page, PREVIEW);
  expect(requests).toHaveLength(29);
  expect(requests.every((u) => u.startsWith('/art-source/audio/'))).toBe(true);
});

test('semua bunyi termuat dan bisa dibaca browser', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page, PREVIEW);
  await clickButton(page, 'Title', 'Dengar Audio');
  await waitForScene(page, 'AssetPreview');
  await audioUnlocked(page);
  const loaded = await page.evaluate(() => window.__BD__!.game.cache.audio.getKeys().length);
  expect(loaded).toBe(29);
  const before = (await audio(page)).log.length;
  await clickButton(page, 'AssetPreview', 'boss_death');
  await played(page, 'sfx_boss_death');
  // Tombol di papan ini tidak ikut membunyikan klik menu agar bunyinya bisa dinilai bersih.
  expect((await audio(page)).log.slice(before)).toEqual(['sfx_boss_death']);
  await clickButton(page, 'AssetPreview', 'boss');
  await expect.poll(async () => (await audio(page)).music).toBe('music_boss');
  await clickButton(page, 'AssetPreview', 'Stop');
  expect((await audio(page)).music).toBeNull();
  expect(errors).toEqual([]);
});

test('musik mengikuti layar, dan aksi di game membunyikan SFX-nya', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  expect((await audio(page)).music).toBe('music_title');
  await enterStageByClicking(page);
  expect((await audio(page)).music).toBe('music_world1');
  // Crossfade selesai: hanya satu lagu yang tersisa (tidak menumpuk).
  await expect.poll(() => playingMusic(page)).toEqual(['music_world1']);
  await played(page, 'sfx_ui_click');
  await played(page, 'sfx_wave_start');

  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetVirtualInput({ moveX: 1, moveY: 0, aimX: 1, aimY: 0, fire: true });
    p.debugPress('dash');
  });
  await played(page, 'sfx_shoot');
  await played(page, 'sfx_dash');

  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(false);
    p.debugDamagePlayer(1);
  });
  await played(page, 'sfx_player_hurt');

  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await played(page, 'sfx_win');
  await waitForScene(page, 'Result');
  expect((await audio(page)).music).toBeNull();
  await clickButton(page, 'Result', 'Ke Peta');
  await waitForScene(page, 'WorldMap');
  expect((await audio(page)).music).toBe('music_title');
  await expect.poll(() => playingMusic(page)).toEqual(['music_title']);
  expect(errors).toEqual([]);
});

test('boss: musik berganti dan tiap serangan punya telegraf bunyi', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await clickButton(page, 'Title', 'Tes Boss');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  await expect.poll(() => playingMusic(page), { timeout: 8000 }).toEqual(['music_boss']);
  await played(page, 'sfx_boss_tele_ring');
  await played(page, 'sfx_boss_ring');
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  await played(page, 'sfx_boss_phase');
  expect(errors).toEqual([]);
});

test('volume SFX 0: tidak ada SFX yang diputar', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => {
    const a = window.__BD__!.game.registry.get('audio') as {
      setVolumes(m: number, s: number): void;
    };
    a.setVolumes(0.7, 0);
  });
  await enterStageByClicking(page);
  await page.evaluate(() =>
    window.__BD__!.play()!.debugSetVirtualInput({
      moveX: 0,
      moveY: 0,
      aimX: 1,
      aimY: 0,
      fire: true,
    }),
  );
  await page.waitForTimeout(800);
  expect((await audio(page)).log.filter((k) => k.startsWith('sfx_'))).toEqual([]);
});

test('browser tanpa Web Audio: tidak macet di layar muat, game berjalan tanpa suara', async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const name of ['AudioContext', 'webkitAudioContext'])
      Object.defineProperty(window, name, { value: undefined });
  });
  const errors = collectErrors(page);
  const requests = audioRequests(page);
  await bootGame(page);
  expect(requests).toEqual([]);
  await enterStageByClicking(page);
  await page.evaluate(() =>
    window.__BD__!.play()!.debugSetVirtualInput({
      moveX: 0,
      moveY: 0,
      aimX: 1,
      aimY: 0,
      fire: true,
    }),
  );
  await waitGameMs(page, 800);
  expect((await audio(page)).log).toEqual([]);
  expect(errors).toEqual([]);
});
