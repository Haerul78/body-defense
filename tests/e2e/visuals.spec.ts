import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, waitForScene } from './helpers';

/** Phase C: sprite final pemain/peluru/item benar-benar dipakai dan beranimasi. */

interface Look {
  playerAnim: string;
  playerPlaying: string | null;
  eyeFrame: number;
  textures: Record<'player' | 'eye' | 'playerBullet' | 'enemyBullet' | 'pickup', string | null>;
  player: { x: number; y: number };
  ended: boolean;
}

const look = (page: Page): Promise<Look> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as Look);

async function start(page: Page): Promise<void> {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await expect.poll(async () => (await look(page)).playerAnim).toBe('idle');
}

const input = (
  page: Page,
  v: Partial<Record<'moveX' | 'moveY' | 'aimX' | 'aimY', number>> & { fire?: boolean },
) =>
  page.evaluate(
    (i) =>
      window.__BD__!.play()!.debugSetVirtualInput({
        moveX: 0,
        moveY: 0,
        aimX: 1,
        aimY: 0,
        fire: false,
        ...i,
      }),
    v,
  );

test('animasi pemain mengikuti keadaan: idle, move, attack, dash, hit', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  expect((await look(page)).playerPlaying).toBe('char_neutrophil_idle');

  await input(page, { moveX: 1 });
  await expect.poll(async () => (await look(page)).playerPlaying).toBe('char_neutrophil_move');

  // Animasi sekali putar hanya 120–150 ms: dicatat tiap frame di halaman, karena polling dari
  // luar browser bisa melewatkannya saat mesin sibuk.
  await page.evaluate(() => {
    const w = window as unknown as { __anims: Set<unknown> };
    w.__anims = new Set();
    const tick = () => {
      const play = window.__BD__!.play();
      if (play) w.__anims.add(play.debugState().playerAnim);
      requestAnimationFrame(tick);
    };
    tick();
  });
  const expectSeen = (anim: string) =>
    expect
      .poll(() =>
        page.evaluate((a) => (window as unknown as { __anims: Set<unknown> }).__anims.has(a), anim),
      )
      .toBe(true);

  await input(page, { fire: true });
  await expectSeen('attack');

  await input(page, { moveX: -1 });
  await page.evaluate(() => window.__BD__!.play()!.debugPress('dash'));
  await expectSeen('dash');

  await input(page, {});
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(1));
  await expectSeen('hit');
  await expect.poll(async () => (await look(page)).playerAnim).toBe('idle');
  expect(errors).toEqual([]);
});

test('mata mengikuti 8 arah bidik', async ({ page }) => {
  await start(page);
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ] as const;
  for (const [frame, [x, y]] of dirs.entries()) {
    await input(page, { aimX: x, aimY: y });
    await expect.poll(async () => (await look(page)).eyeFrame).toBe(frame);
  }
});

test('peluru & item memakai sprite final dan animasinya berjalan', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugSpawn('influenza', 3);
    p.debugSpawnPickup('barbel');
  });
  // Barbel muncul 30 px dari pemain: di dalam radius magnet, jadi dicek segera.
  expect((await look(page)).textures.pickup).toBe('pickup_barbel');
  await input(page, { fire: true });
  await expect.poll(async () => (await look(page)).textures.playerBullet).toBe('proj_player');
  await expect
    .poll(async () => (await look(page)).textures.enemyBullet, { timeout: 8000 })
    .toBe('proj_enemy');
  expect((await look(page)).textures.player).toBe('char_neutrophil');

  // Frame animasi peluru benar-benar berganti (preUpdate sprite ter-pool berjalan).
  const frames = new Set<string>();
  await expect
    .poll(
      async () => {
        const f = await page.evaluate(() => {
          const scene = window.__BD__!.game.scene.getScene('Game')!;
          const b = scene.children.list.find((c) => {
            const s = c as unknown as { active: boolean; texture?: { key: string } };
            return s.active && s.texture?.key === 'proj_player';
          }) as unknown as { frame: { name: string } } | undefined;
          return b?.frame.name ?? null;
        });
        if (f !== null) frames.add(f);
        return frames.size;
      },
      { intervals: [30] },
    )
    .toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('kalah memutar animasi death pemain', async ({ page }) => {
  await start(page);
  const playing = await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugDamagePlayer(99);
    return (p.debugState() as { playerPlaying: string }).playerPlaying;
  });
  expect(playing).toBe('char_neutrophil_death');
  await waitForScene(page, 'Result');
});

test('peta Tiled World 1 termuat di Phaser tanpa error (acceptance A.4)', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('AssetPreview', { floor: true }));
  await page.waitForFunction(() => window.__BD__?.spike?.textureLoaded === true);
  const layers = await page.evaluate(() => {
    const scene = window.__BD__!.game.scene.getScene('AssetPreview')!;
    return scene.children.list
      .filter((c) => c.type === 'TilemapLayer')
      .map((c) => {
        const l = c as unknown as { y: number; layer: { name: string } };
        return `${l.layer.name}@${l.y}`;
      });
  });
  expect(layers).toEqual(['floor@0', 'walls@0', 'wall_bottom@8']);
  expect(errors).toEqual([]);
});

/** Ringkasan objek latar di scene Game. */
const arenaInfo = (page: Page) =>
  page.evaluate(() => {
    const scene = window.__BD__!.game.scene.getScene('Game')!;
    type Obj = {
      type: string;
      active: boolean;
      depth: number;
      x: number;
      y: number;
      texture?: { key: string };
      layer?: { name: string };
    };
    const list = scene.children.list as unknown as Obj[];
    const of = (key: string) => list.filter((c) => c.texture?.key === key);
    return {
      layers: list.filter((c) => c.type === 'TilemapLayer').map((c) => `${c.layer!.name}@${c.y}`),
      layerDepth: Math.max(...list.filter((c) => c.type === 'TilemapLayer').map((c) => c.depth)),
      rbcX: of('deco_rbc').map((c) => c.x),
      rbcDepth: Math.max(...of('deco_rbc').map((c) => c.depth)),
      bulletDepths: of('proj_player')
        .filter((c) => c.active)
        .map((c) => c.depth),
      updateListeners: scene.events.listenerCount('update'),
    };
  });

test('lantai di scene Game: tilemap, urutan gambar, hanyut berhenti saat pause', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await start(page);
  await input(page, { fire: true });
  await expect.poll(async () => (await arenaInfo(page)).bulletDepths.length).toBeGreaterThan(0);
  const a = await arenaInfo(page);
  expect(a.layers).toEqual(['floor@0', 'walls@0', 'wall_bottom@8']);
  expect(a.rbcX.length).toBe(14);
  // Peluru harus di atas dinding dan hiasan.
  for (const d of a.bulletDepths) expect(d).toBeGreaterThan(Math.max(a.layerDepth, a.rbcDepth));

  await page.waitForTimeout(300);
  expect((await arenaInfo(page)).rbcX).not.toEqual(a.rbcX);

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  const paused = (await arenaInfo(page)).rbcX;
  await page.waitForTimeout(400);
  expect((await arenaInfo(page)).rbcX).toEqual(paused);
  expect(errors).toEqual([]);
});

test('mengulang stage berkali-kali tidak menumpuk listener latar', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  const first = (await arenaInfo(page)).updateListeners;
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => window.__BD__!.goto('Title'));
    await waitForScene(page, 'Title');
    await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
    await waitForScene(page, 'HUD');
  }
  await page.waitForTimeout(200);
  const after = await arenaInfo(page);
  expect(after.updateListeners).toBe(first);
  expect(after.rbcX.length).toBe(14);
  expect(errors).toEqual([]);
});

/** Mengamati alpha sprite tiap frame; mengembalikan waktu mulai redup & nilai redup yang muncul. */
const sampleAlpha = (page: Page, texturePrefix: string, durationMs: number) =>
  page.evaluate(
    async ([prefix, ms]) => {
      const scene = window.__BD__!.game.scene.getScene('Game')!;
      type S = { texture?: { key: string }; active: boolean; alpha: number };
      const sprite = (scene.children.list as unknown as S[]).find(
        (c) => c.active && c.texture?.key.startsWith(prefix as string),
      )!;
      const onsets: number[] = [];
      const dimValues = new Set<number>();
      // Hanya perubahan terang -> redup yang teramati. Bila pengamatan dimulai di tengah fase
      // redup, awal fasenya tidak diketahui; menghitungnya di waktu 0 memalsukan kedip ke-4.
      let dim: boolean | undefined;
      const t0 = performance.now();
      await new Promise<void>((done) => {
        const tick = () => {
          const t = performance.now() - t0;
          const now = sprite.active && sprite.alpha < 0.99;
          if (now) dimValues.add(Math.round(sprite.alpha * 100) / 100);
          if (now && dim === false) onsets.push(Math.round(t));
          dim = now;
          if (t < (ms as number)) requestAnimationFrame(tick);
          else done();
        };
        tick();
      });
      return { onsets, dimValues: [...dimValues] };
    },
    [texturePrefix, durationMs] as const,
  );

const maxPerSecond = (onsets: number[]): number =>
  Math.max(0, ...onsets.map((a) => onsets.filter((b) => b >= a && b < a + 1000).length));

for (const calm of [false, true]) {
  const label = calm ? '"Kurangi kilatan" aktif: redup tetap' : 'maksimal 3 kedip per detik';

  test(`kedip pemain kebal & item hampir hilang - ${label}`, async ({ page }) => {
    await start(page);
    await page.evaluate((on) => {
      const save = window.__BD__!.game.registry.get('saveManager') as {
        current: { settings: { reduceFlashes: boolean } };
      };
      save.current.settings.reduceFlashes = on;
    }, calm);

    await page.evaluate(() => window.__BD__!.play()!.debugDamagePlayer(1));
    const player = await sampleAlpha(page, 'char_neutrophil', 900);

    // Item ditinggal di luar radius magnet; kedip dimulai 2 detik sebelum umurnya (9 detik) habis.
    await page.evaluate(() => {
      const p = window.__BD__!.play()!;
      p.debugSetInvincible(true);
      p.debugSpawnPickup('sayur');
      p.debugTeleportPlayer(60, 60);
    });
    await page.waitForTimeout(7100);
    const item = await sampleAlpha(page, 'pickup_sayur', 1600);

    console.log(`kedip (calm=${calm}) pemain ${player.onsets} | item ${item.onsets}`);
    for (const seen of [player, item]) {
      expect(maxPerSecond(seen.onsets)).toBeLessThanOrEqual(3);
      if (calm) {
        // Redup sekali lalu tetap: tidak ada kedip berulang.
        expect(seen.onsets.length).toBeLessThanOrEqual(1);
        expect(seen.dimValues).toEqual([0.55]);
      } else {
        expect(seen.onsets.length).toBeGreaterThan(1);
        expect(seen.dimValues).toEqual([0.35]);
      }
    }
  });
}
