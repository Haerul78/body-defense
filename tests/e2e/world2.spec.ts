import { expect, test, type Page } from '@playwright/test';
import { bootGame, clickButton, collectErrors, waitForScene, waitGameMs } from './helpers';

/** Phase G: World 2 (Paru-paru): napas, lendir, Spora Jamur, Virus Pembelah, Influenza Prime, Sel T. */

interface W2State {
  player: { x: number; y: number };
  enemies: number;
  enemyKinds: string[];
  enemyPositions: { x: number; y: number }[];
  enemySpeeds: number[];
  enemyBullets: number;
  breath: { phase: string; radial: number };
  inMucus: boolean;
  hp: number;
  maxHp: number;
  score: number;
  elapsedMs: number;
  stats: { pierce: number; bulletRange: number; moveSpeed: number; shots: number };
  abilityId: string | null;
  abilityReady: number;
  boss: { mode: string; hp: number; maxHp: number; phase: number } | null;
}

const state = (page: Page): Promise<W2State> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as W2State);

interface SaveView {
  unlockedCharacters: string[];
  codex: string[];
  progress: Record<string, { cleared: boolean }>;
}

const readSave = (page: Page): Promise<SaveView> =>
  page.evaluate(() => {
    const s = (window.__BD__!.game.registry.get('saveManager') as { current: SaveView }).current;
    return {
      unlockedCharacters: [...s.unlockedCharacters],
      codex: [...s.codex],
      progress: structuredClone(s.progress),
    };
  });

const patchSave = (
  page: Page,
  patch: { progress?: Record<string, unknown>; language?: string; codex?: string[] },
) =>
  page.evaluate(async (p) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(
        fn: (d: {
          progress: Record<string, unknown>;
          codex: string[];
          settings: { language: string };
        }) => void,
      ): Promise<void>;
    };
    await save.update((d) => {
      if (p.progress) d.progress = p.progress;
      if (p.codex) d.codex = p.codex;
      if (p.language) d.settings.language = p.language;
    });
  }, patch);

const cleared = (...ids: string[]) =>
  Object.fromEntries(ids.map((id) => [id, { cleared: true, bestScore: 5000, bestRank: 'B' }]));

const texts = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate((key) => {
    type Node = { type: string; text?: string; visible?: boolean; list?: Node[] };
    const flat = (nodes: Node[]): Node[] =>
      nodes.flatMap((n) => (n.type === 'Container' ? flat(n.list ?? []) : [n]));
    return flat(window.__BD__!.game.scene.getScene(key)!.children.list as unknown as Node[])
      .filter((n) => n.type === 'Text' && n.visible !== false)
      .map((n) => n.text ?? '');
  }, scene);

const start = async (page: Page, stage: string, character = 'neutrophil'): Promise<void> => {
  await page.evaluate(([s, c]) => window.__BD__!.goto('Game', { stageId: s, characterId: c }), [
    stage,
    character,
  ] as const);
  await waitForScene(page, 'Game');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(true);
    g.debugKillAll();
    g.debugTeleportPlayer(300, 180);
    g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: false });
  });
};

const buttonState = (page: Page, scene: string, label: string) =>
  page.evaluate(
    ([k, l]) => {
      const b = window.__BD__!.game.scene.getScene(k!)!.children.getByName(`btn:${l}`) as {
        isEnabled: boolean;
      } | null;
      return b ? { exists: true, enabled: b.isEnabled } : { exists: false, enabled: false };
    },
    [scene, label] as const,
  );

// ---------- Peta dan alur ----------

test('peta: World 2 terkunci di awal, terbuka setelah 1-3, dan bisa dibuka dari tab', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('WorldMap'));
  await waitForScene(page, 'WorldMap');
  expect(await texts(page, 'WorldMap')).toContain('World 1 - Pembuluh Darah');
  expect(await buttonState(page, 'WorldMap', 'World 2 >')).toEqual({
    exists: true,
    enabled: false,
  });
  expect((await texts(page, 'WorldMap')).some((t) => t.includes('Paru-paru'))).toBe(false);

  await patchSave(page, { progress: cleared('1-1', '1-2', '1-3') });
  await page.evaluate(() => window.__BD__!.goto('WorldMap'));
  await waitForScene(page, 'WorldMap');
  // World awal = yang berisi stage terbuka yang belum dimenangkan: langsung World 2.
  expect(await texts(page, 'WorldMap')).toContain('World 2 - Paru-paru');
  const all = await texts(page, 'WorldMap');
  expect(all.some((t) => t.includes('Paru-paru - Napas Pertama'))).toBe(true);
  expect(all.some((t) => t.includes('Menangkan 2-1 dulu'))).toBe(true); // 2-2 terkunci

  await clickButton(page, 'WorldMap', '< World 1');
  await expect.poll(() => texts(page, 'WorldMap')).toContain('World 1 - Pembuluh Darah');
  await clickButton(page, 'WorldMap', 'World 2 >');
  await expect.poll(() => texts(page, 'WorldMap')).toContain('World 2 - Paru-paru');
  await clickButton(page, 'WorldMap', '2-1');
  await waitForScene(page, 'Game');
  expect(errors).toEqual([]);
});

test('menang 1-3 menawarkan lanjut ke 2-1 dan menyebut World 1 selesai', async ({ page }) => {
  await bootGame(page);
  await start(page, '1-3');
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  await page.waitForTimeout(300);
  const t = await texts(page, 'Result');
  expect(t).toContain('World 1 selesai!');
  expect(t.some((x) => x.includes('segera hadir'))).toBe(false);
  expect(t).toContain('Lanjut ke 2-1');
});

test('menang 2-3: World 2 selesai, World 3 segera hadir, Sel T terbuka, entri Ensiklopedia baru', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, { progress: cleared('1-1', '1-2', '1-3', '2-1', '2-2') });
  await start(page, '2-3');
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  await page.waitForTimeout(300);
  const t = await texts(page, 'Result');
  expect(t).toContain('World 2 selesai!');
  expect(t).toContain('World 3 segera hadir.');
  // Progres yang diisi tangan juga memenuhi syarat Makrofag, jadi keduanya diumumkan.
  expect(t.some((x) => x.startsWith('SEL BARU TERBUKA') && x.includes('Sel T'))).toBe(true);
  expect((await readSave(page)).unlockedCharacters).toContain('tcell');
});

// ---------- Napas ----------

test('napas (2-2): tarik napas menarik ke tengah, embus mendorong keluar, tenang diam', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await bootGame(page);
  await start(page, '2-2');
  const x = async () => (await state(page)).player.x;
  const place = () =>
    page.evaluate(() => {
      const g = window.__BD__!.play()!;
      g.debugKillAll();
      g.debugTeleportPlayer(500, 180);
    });

  await page.evaluate(() => window.__BD__!.play()!.debugSetBreathTime(1000)); // tenang
  await place();
  const calm0 = await x();
  await waitGameMs(page, 500);
  expect(Math.abs((await x()) - calm0)).toBeLessThanOrEqual(1);

  await page.evaluate(() => window.__BD__!.play()!.debugSetBreathTime(8000)); // tarik napas
  await place();
  const in0 = await x();
  await waitGameMs(page, 500);
  expect((await state(page)).breath.phase).toBe('inhale');
  expect(in0 - (await x())).toBeGreaterThan(8); // terdorong ke kiri (menuju tengah 320)

  await page.evaluate(() => window.__BD__!.play()!.debugSetBreathTime(11_000)); // embus
  await place();
  const out0 = await x();
  await waitGameMs(page, 500);
  expect((await state(page)).breath.phase).toBe('exhale');
  expect((await x()) - out0).toBeGreaterThan(8); // menjauhi tengah
});

test('stage tanpa napas (2-1) tidak terdorong walau waktu napas dipaksa', async ({ page }) => {
  await bootGame(page);
  await start(page, '2-1');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetBreathTime(8000);
    g.debugTeleportPlayer(500, 250);
  });
  const x0 = (await state(page)).player.x;
  await waitGameMs(page, 400);
  const s = await state(page);
  expect(Math.abs(s.player.x - x0)).toBeLessThanOrEqual(1);
  expect(s.breath.radial).toBe(0);
});

test('peringatan napas memunculkan banner dalam bahasa yang dipilih', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => {
    const bus = window.__BD__!.game.registry.get('events') as {
      on(e: string, fn: (t: string) => void): void;
    };
    const log: string[] = [];
    (window as unknown as { __b: string[] }).__b = log;
    bus.on('hud:banner', (t) => log.push(t));
  });
  await start(page, '2-2');
  await page.evaluate(() => window.__BD__!.play()!.debugSetBreathTime(6100));
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __b: string[] }).__b))
    .toContain('NAPAS DALAM!');
});

// ---------- Lendir ----------

test('lendir (2-1): pemain dan musuh melambat di dalam genangan', async ({ page }) => {
  await bootGame(page);
  await start(page, '2-1');
  const run = async (x: number, y: number): Promise<number> => {
    await page.evaluate(
      ([px, py]) => {
        const g = window.__BD__!.play()!;
        g.debugTeleportPlayer(px!, py!);
        g.debugSetVirtualInput({ moveX: 1, moveY: 0, aimX: 1, aimY: 0, fire: false });
      },
      [x, y] as const,
    );
    const before = (await state(page)).player.x;
    await waitGameMs(page, 400);
    const after = (await state(page)).player.x;
    await page.evaluate(() => window.__BD__!.play()!.debugSetVirtualInput(null));
    return after - before;
  };
  // Genangan (160,110) r44: pemain di dalam; titik kontrol di luar mana pun.
  await page.evaluate(() => window.__BD__!.play()!.debugTeleportPlayer(160, 110));
  expect((await state(page)).inMucus).toBe(true);
  const slow = await run(160, 110);
  await page.evaluate(() => window.__BD__!.play()!.debugTeleportPlayer(300, 60));
  expect((await state(page)).inMucus).toBe(false);
  const fast = await run(300, 60);
  expect(fast).toBeGreaterThan(40);
  expect(slow / fast).toBeLessThan(0.7);
  expect(slow / fast).toBeGreaterThan(0.4);

  // Musuh: di dalam genangan 70% dari kecepatan normal.
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: false });
    g.debugTeleportPlayer(560, 330);
    g.debugSpawnAt('bacil', 160, 110); // di dalam
    g.debugSpawnAt('bacil', 300, 60); // di luar
  });
  await waitGameMs(page, 150);
  const s = await state(page);
  const speeds = s.enemyPositions.map((p, i) => ({ p, v: s.enemySpeeds[i]! }));
  const inside = speeds.find(({ p }) => Math.hypot(p.x - 160, p.y - 110) < 30)!;
  const outside = speeds.find(({ p }) => Math.hypot(p.x - 300, p.y - 60) < 30)!;
  expect(inside.v).toBeLessThan(outside.v * 0.85);
});

// ---------- Musuh baru ----------

test('Spora Jamur: diam di tempat, menembakkan spora, dan tidak terdorong napas', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await bootGame(page);
  await start(page, '2-2');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('spore', 450, 180);
    g.debugSetBreathTime(8000); // tarik napas: musuh lain akan terseret, turret tidak
  });
  const x0 = (await state(page)).enemyPositions[0]!.x;
  await expect
    .poll(async () => (await state(page)).enemyBullets, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(1);
  const s = await state(page);
  expect(s.enemySpeeds[0]).toBe(0);
  expect(Math.abs(s.enemyPositions[0]!.x - x0)).toBeLessThanOrEqual(1);
  expect(s.enemyKinds[0]).toBe('spore');
});

test('Virus Pembelah: saat mati membelah jadi 2 kokus (tidak berantai), dan skip wave tidak membelah', async ({
  page,
}) => {
  await bootGame(page);
  await start(page, '2-1');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('splitter', 380, 180);
    g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: true });
  });
  // Pada bingkai tepat saat Virus Pembelah hilang, hitung kokus yang muncul di dekat titik matinya
  // (kokus gelombang biasa muncul di tepi arena, jadi tidak ikut terhitung).
  const born = await page.evaluate(
    () =>
      new Promise<{ near: number; splitters: number }>((resolve) => {
        const g = window.__BD__!.play()!;
        let last = { x: 380, y: 180 };
        const tick = (): void => {
          const s = g.debugState() as unknown as {
            enemyKinds: string[];
            enemyPositions: { x: number; y: number }[];
          };
          const i = s.enemyKinds.indexOf('splitter');
          if (i >= 0) {
            last = s.enemyPositions[i]!;
            requestAnimationFrame(tick);
            return;
          }
          const near = s.enemyPositions.filter(
            (p, k) => s.enemyKinds[k] === 'coccus' && Math.hypot(p.x - last.x, p.y - last.y) < 40,
          ).length;
          resolve({ near, splitters: s.enemyKinds.filter((k) => k === 'splitter').length });
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(born).toEqual({ near: 2, splitters: 0 });

  // debugKillAll (dipakai skip wave) tidak membelah: tidak menumpuk musuh baru.
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetVirtualInput(null);
    g.debugKillAll();
    g.debugSpawnAt('splitter', 380, 180);
    g.debugKillAll();
  });
  expect((await state(page)).enemies).toBe(0);
});

// ---------- Boss ----------

test('Influenza Prime: spiral keluar berurutan, lalu boss tumbang membuka entri dan Sel T', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '2-3', startAtBoss: true }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  await expect.poll(async () => (await state(page)).boss?.mode, { timeout: 8000 }).toBe('fight');
  expect((await state(page)).boss!.maxHp).toBe(160);
  // Spiral fase 1: peluru muncul bertahap (bukan semuanya sekaligus).
  const seen: number[] = [];
  await expect
    .poll(
      async () => {
        const n = (await state(page)).enemyBullets;
        seen.push(n);
        return n;
      },
      { timeout: 20_000, intervals: [150] },
    )
    .toBeGreaterThanOrEqual(6);
  expect(Math.min(...seen.filter((n) => n > 0))).toBeLessThan(18); // tidak muncul 18 sekaligus

  for (let i = 0; i < 3; i++) {
    await expect.poll(async () => (await state(page)).boss?.mode, { timeout: 8000 }).toBe('fight');
    await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  }
  await waitForScene(page, 'Result');
  await page.waitForTimeout(300);
  const t = await texts(page, 'Result');
  expect(t.some((x) => x.includes('ENTRI BARU') && x.includes('Influenza Prime'))).toBe(true);
  expect(t).toContain('SEL BARU TERBUKA: Sel T');
  const save = await readSave(page);
  expect(save.codex).toContain('influenzaPrime');
  expect(save.unlockedCharacters).toContain('tcell');
  expect(errors).toEqual([]);
});

// ---------- Sel T ----------

test('Sel T: menembus 1 musuh, jangkauan lebih jauh, dan Perforin menembus banyak musuh', async ({
  page,
}) => {
  await bootGame(page);
  await start(page, '2-1', 'tcell');
  const s0 = await state(page);
  expect(s0.abilityId).toBe('perforin');
  expect(s0.stats.pierce).toBe(1);
  expect(s0.stats.bulletRange).toBeCloseTo(170 * 1.15);
  expect(s0.stats.moveSpeed).toBeCloseTo(150 * 1.05);
  expect(s0.maxHp).toBe(3);

  // Tiga musuh berderet (HP 2): satu Perforin (damage 6, tembus 8) menewaskan semuanya.
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('bacil', 335, 180);
    g.debugSpawnAt('bacil', 360, 180);
    g.debugSpawnAt('bacil', 385, 180);
    g.debugPress('ability');
  });
  await expect.poll(async () => (await state(page)).enemies, { timeout: 5000 }).toBe(0);
  expect((await state(page)).abilityReady).toBeLessThan(0.3);
  expect((await state(page)).score).toBeGreaterThan(0);
});

test('tiap stage World 2 bisa dimulai tanpa error dan memuat musuh barunya', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  for (const [stage, kind] of [
    ['2-1', 'splitter'],
    ['2-2', 'spore'],
  ] as const) {
    await start(page, stage);
    await page.evaluate((k) => {
      const g = window.__BD__!.play()!;
      g.debugSpawn(k, 2);
    }, kind);
    expect((await state(page)).enemyKinds.filter((k) => k === kind)).toHaveLength(2);
  }
  expect(errors).toEqual([]);
});

test('Spora Jamur layu sendiri setelah 28 detik (tanpa skor), sehingga tidak menahan wave', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await bootGame(page);
  await start(page, '2-1');
  await page.evaluate(() => window.__BD__!.play()!.debugSpawnAt('spore', 540, 300));
  const score0 = (await state(page)).score;
  // waitGameMs menunggu paling lama 15 detik; di sini 26 detik game, jadi pantau jam game sendiri.
  const t0 = (await state(page)).elapsedMs;
  await expect
    .poll(async () => (await state(page)).elapsedMs, { timeout: 40_000, intervals: [250] })
    .toBeGreaterThanOrEqual(t0 + 26_000);
  expect((await state(page)).enemyKinds).toContain('spore');
  await expect
    .poll(async () => (await state(page)).enemyKinds.includes('spore'), { timeout: 15_000 })
    .toBe(false);
  expect((await state(page)).score).toBe(score0); // layu bukan dibunuh: tanpa skor
});

// ---------- Sprite dan arena final ----------

interface Look {
  texture: string;
  tinted: boolean;
  anim: string | null;
}

/** Tampilan sprite aktif dengan salah satu tekstur ini (cari di seluruh isi scene). */
const looks = (page: Page, scene: string, prefix: string): Promise<Look[]> =>
  page.evaluate(
    ([key, p]) => {
      const list = window.__BD__!.game.scene.getScene(key!)!.children.list as unknown as {
        active: boolean;
        visible: boolean;
        texture?: { key: string };
        isTinted?: boolean;
        anims?: { currentAnim: { key: string } | null };
      }[];
      return list
        .filter((c) => c.active && c.visible && c.texture?.key.startsWith(p!))
        .map((c) => ({
          texture: c.texture!.key,
          tinted: c.isTinted === true,
          anim: c.anims?.currentAnim?.key ?? null,
        }));
    },
    [scene, prefix] as const,
  );

/** Tileset yang dipakai tiap layer peta arena di Game. */
const arenaTiles = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const list = window.__BD__!.game.scene.getScene('Game')!.children.list as unknown as {
      tilemap?: { tilesets: { image: { key: string } }[] };
    }[];
    return [...new Set(list.flatMap((c) => c.tilemap?.tilesets.map((t) => t.image.key) ?? []))];
  });

test('World 2 memakai lantai paru-paru; World 1 tetap pembuluh darah', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  for (const [stage, tiles] of [
    ['2-1', 'tiles_world2_lung'],
    ['1-1', 'tiles_world1_vessel'],
    ['2-3', 'tiles_world2_lung'],
  ] as const) {
    await start(page, stage);
    await expect.poll(() => arenaTiles(page)).toEqual([tiles]);
  }
  expect(errors).toEqual([]);
});

test('Spora Jamur dan Virus Pembelah memakai sprite finalnya sendiri, tanpa warna pengganti', async ({
  page,
}) => {
  await bootGame(page);
  await start(page, '2-1');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawnAt('spore', 500, 100);
    g.debugSpawnAt('splitter', 500, 260);
  });
  for (const key of ['enemy_spore', 'enemy_splitter']) {
    await expect
      .poll(() => looks(page, 'Game', key))
      .toContainEqual({ texture: key, tinted: false, anim: `${key}_move` });
  }
});

test('Influenza Prime memakai sheet bossnya sendiri, tanpa warna pengganti', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '2-3', startAtBoss: true }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  await expect.poll(async () => (await state(page)).boss?.mode, { timeout: 8000 }).toBe('fight');
  const seen = await looks(page, 'Game', 'boss_');
  expect(seen).toHaveLength(1);
  expect(seen[0]!.texture).toBe('boss_influenza_prime');
  expect(seen[0]!.tinted).toBe(false);
  expect(seen[0]!.anim).toMatch(/^boss_influenza_prime_/);
});

test('Sel T memakai badan finalnya sendiri, di game dan di pratinjau pilihan sel', async ({
  page,
}) => {
  await bootGame(page);
  await start(page, '2-1', 'tcell');
  expect(await looks(page, 'Game', 'char_neutrophil')).not.toContainEqual(
    expect.objectContaining({ texture: 'char_neutrophil' }),
  );
  const inGame = await looks(page, 'Game', 'char_tcell');
  expect(inGame).toHaveLength(1);
  expect(inGame[0]!.tinted).toBe(false);

  await page.evaluate(async () => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { unlockedCharacters: string[] }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.unlockedCharacters = ['neutrophil', 'macrophage', 'tcell'];
    });
  });
  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(() => looks(page, 'CharacterSelect', 'char_tcell'))
    .toEqual([{ texture: 'char_tcell', tinted: false, anim: 'char_tcell_idle' }]);
});
