import { expect, test, type Page } from '@playwright/test';
import {
  bootGame,
  clickButton,
  collectErrors,
  focusedButton,
  waitForScene,
  waitGameMs,
} from './helpers';

/** Phase F batch 10: membuka dan memainkan Makrofag (Sel T belum tersedia). */

interface SaveView {
  unlockedCharacters: string[];
  progress: Record<string, { cleared: boolean }>;
}

const readSave = (page: Page): Promise<SaveView> =>
  page.evaluate(() => {
    const s = (window.__BD__!.game.registry.get('saveManager') as { current: SaveView }).current;
    return {
      unlockedCharacters: [...s.unlockedCharacters],
      progress: structuredClone(s.progress),
    };
  });

const patchSave = (
  page: Page,
  patch: { unlockedCharacters?: string[]; progress?: Record<string, unknown>; language?: string },
) =>
  page.evaluate(async (p) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(
        fn: (d: {
          unlockedCharacters: string[];
          progress: Record<string, unknown>;
          settings: { language: string };
        }) => void,
      ): Promise<void>;
    };
    await save.update((d) => {
      if (p.unlockedCharacters) d.unlockedCharacters = p.unlockedCharacters;
      if (p.progress) d.progress = p.progress;
      if (p.language) d.settings.language = p.language;
    });
  }, patch);

const texts = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate((key) => {
    type Node = { type: string; text?: string; visible?: boolean; list?: Node[] };
    const flat = (nodes: Node[]): Node[] =>
      nodes.flatMap((n) => (n.type === 'Container' ? flat(n.list ?? []) : [n]));
    return flat(window.__BD__!.game.scene.getScene(key)!.children.list as unknown as Node[])
      .filter((n) => n.type === 'Text' && n.visible !== false)
      .map((n) => n.text ?? '');
  }, scene);

interface PlayState {
  characterId: string;
  maxHp: number;
  hp: number;
  stats: { moveSpeed: number; shots: number; bulletRange: number; spreadDeg: number };
  shotsFired: number;
  playerBullets: number;
}

const state = (page: Page): Promise<PlayState> =>
  page.evaluate(() => window.__BD__!.play()!.debugState() as unknown as PlayState);

const startGame = async (page: Page, stageId: string, characterId?: string): Promise<void> => {
  await page.evaluate(([s, c]) => window.__BD__!.goto('Game', { stageId: s, characterId: c }), [
    stageId,
    characterId,
  ] as const);
  await waitForScene(page, 'Game');
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSetInvincible(true);
    g.debugKillAll();
  });
};

const winStage = async (page: Page, stageId: string, win = true): Promise<void> => {
  await startGame(page, stageId);
  await page.evaluate((w) => window.__BD__!.play()!.endRun(w), win);
  await waitForScene(page, 'Result');
  await page.waitForTimeout(200);
};

const resultOf = (page: Page) =>
  page.evaluate(
    () =>
      (
        window.__BD__!.game.scene.getScene('Result') as unknown as {
          result: { newCharacters: string[] };
        }
      ).result,
  );

test('di awal Makrofag terkunci dengan petunjuk cara membukanya; Sel T segera hadir', async ({
  page,
}) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  const all = await texts(page, 'CharacterSelect');
  expect(all).toContain('Makrofag (terkunci)');
  expect(all).toContain('Sel T (terkunci)');
  const hint = all.find((t) => t.includes('menangkan 1-3'));
  expect(hint).toContain('Makrofag: menangkan 1-3 untuk membuka');
  expect(hint).toContain('Sel T: segera hadir');
  expect((await readSave(page)).unlockedCharacters).toEqual(['neutrophil']);
});

test('menang 1-3 membuka Makrofag, diumumkan di layar hasil, dan tersimpan', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await winStage(page, '1-3');
  expect((await resultOf(page)).newCharacters).toEqual(['macrophage']);
  expect(await texts(page, 'Result')).toContain('SEL BARU TERBUKA: Makrofag');
  const save = await readSave(page);
  expect(save.unlockedCharacters).toEqual(['neutrophil', 'macrophage']);
  expect(save.progress['1-3']!.cleared).toBe(true);
  expect(errors).toEqual([]);
});

test('menang stage lain atau kalah di 1-3 tidak membuka Makrofag', async ({ page }) => {
  await bootGame(page);
  await winStage(page, '1-1');
  expect((await resultOf(page)).newCharacters).toEqual([]);
  expect((await readSave(page)).unlockedCharacters).toEqual(['neutrophil']);

  await winStage(page, '1-3', false);
  expect((await resultOf(page)).newCharacters).toEqual([]);
  expect((await readSave(page)).unlockedCharacters).toEqual(['neutrophil']);
  expect((await texts(page, 'Result')).some((t) => t.startsWith('SEL BARU'))).toBe(false);
});

test('menang 1-3 lagi tidak mengumumkan ulang dan tidak menggandakan di save', async ({ page }) => {
  await bootGame(page);
  await winStage(page, '1-3');
  await winStage(page, '1-3');
  expect((await resultOf(page)).newCharacters).toEqual([]);
  expect((await texts(page, 'Result')).some((t) => t.startsWith('SEL BARU'))).toBe(false);
  expect((await readSave(page)).unlockedCharacters).toEqual(['neutrophil', 'macrophage']);
});

test('save lama yang sudah memenangkan 1-3 membuka Makrofag diam-diam di Pilih Sel', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, {
    progress: { '1-3': { cleared: true, bestScore: 40_000, bestRank: 'A' } },
  });
  expect((await readSave(page)).unlockedCharacters).toEqual(['neutrophil']);
  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  expect(await texts(page, 'CharacterSelect')).toContain('Makrofag');
  expect(await texts(page, 'CharacterSelect')).not.toContain('Makrofag (terkunci)');
  await expect
    .poll(async () => (await readSave(page)).unlockedCharacters)
    .toEqual(['neutrophil', 'macrophage']);
});

test('memilih Makrofag lewat keyboard: pratinjau, lalu bermain dengan 4 hati dan stat barunya', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, { unlockedCharacters: ['neutrophil', 'macrophage'] });
  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  expect(await focusedButton(page, 'CharacterSelect')).toBe('btn:Neutrofil');
  expect(await texts(page, 'CharacterSelect')).toContain('Seimbang');

  await page.keyboard.press('ArrowDown');
  await expect.poll(() => focusedButton(page, 'CharacterSelect')).toBe('btn:Makrofag');
  await expect
    .poll(async () => await texts(page, 'CharacterSelect'))
    .toEqual(
      expect.arrayContaining([
        'Tank jarak dekat',
        'Semburan 3 arah, jarak pendek',
        '4 hati, gerak lebih lambat',
        'Q: Fagositosis, telan musuh kecil di depan; pulih 1 hati bila dapat 2',
      ]),
    );
  expect(await texts(page, 'CharacterSelect')).not.toContain('Seimbang');

  await page.keyboard.press('Enter');
  await waitForScene(page, 'WorldMap');
  await clickButton(page, 'WorldMap', '1-1');
  await waitForScene(page, 'Game');
  const s = await state(page);
  expect(s.characterId).toBe('macrophage');
  expect(s.maxHp).toBe(4);
  expect(s.hp).toBe(4);
  expect(s.stats.shots).toBe(3);
  expect(s.stats.spreadDeg).toBe(22);
  expect(s.stats.bulletRange).toBeCloseTo(170 * 0.55);
  expect(s.stats.moveSpeed).toBeCloseTo(150 * 0.9);
});

test('Neutrofil tetap 3 hati dan 1 granula (tidak terpengaruh sel lain)', async ({ page }) => {
  await bootGame(page);
  await startGame(page, '1-1', 'neutrophil');
  const s = await state(page);
  expect([s.characterId, s.maxHp, s.stats.shots, s.stats.moveSpeed, s.stats.bulletRange]).toEqual([
    'neutrophil',
    3,
    1,
    150,
    170,
  ]);
});

for (const bad of ['tcell', 'hantu', undefined]) {
  test(`sel ${String(bad)} yang tidak tersedia/tidak dikenal jatuh ke Neutrofil`, async ({
    page,
  }) => {
    await bootGame(page);
    await startGame(page, '1-1', bad);
    expect((await state(page)).characterId).toBe('neutrophil');
    expect((await state(page)).maxHp).toBe(3);
  });
}

test('satu tembakan: Makrofag melepas 3 granula berjarak pendek, Neutrofil 1 granula berjarak jauh', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await bootGame(page);
  const volley = async (id: string) => {
    await startGame(page, '1-1', id);
    const before = (await state(page)).shotsFired;
    const bullets = await page.evaluate(
      (b) =>
        new Promise<number>((resolve) => {
          const g = window.__BD__!.play()!;
          g.debugSetVirtualInput({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, fire: true });
          const timer = setInterval(() => {
            const s = g.debugState() as unknown as { shotsFired: number; playerBullets: number };
            if (s.shotsFired > b) {
              clearInterval(timer);
              g.debugSetVirtualInput(null);
              resolve(s.playerBullets);
            }
          }, 5);
        }),
      before,
    );
    await waitGameMs(page, 350);
    return { bullets, left: (await state(page)).playerBullets };
  };

  expect(await volley('macrophage')).toEqual({ bullets: 3, left: 0 }); // jarak 93 px habis < 350 ms
  expect(await volley('neutrophil')).toEqual({ bullets: 1, left: 1 }); // jarak 170 px masih terbang
});

test('"Ulangi" dari layar hasil mempertahankan Makrofag', async ({ page }) => {
  await bootGame(page);
  await patchSave(page, { unlockedCharacters: ['neutrophil', 'macrophage'] });
  await startGame(page, '1-1', 'macrophage');
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  await page.waitForTimeout(400);
  await clickButton(page, 'Result', 'Ulangi');
  await waitForScene(page, 'Game');
  expect((await state(page)).characterId).toBe('macrophage');
});

test('bahasa Inggris: petunjuk membuka, pengumuman, dan pratinjau Makrofag', async ({ page }) => {
  await bootGame(page);
  await patchSave(page, { language: 'en' });
  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  const hint = (await texts(page, 'CharacterSelect')).find((t) => t.includes('win 1-3'));
  expect(hint).toContain('Macrophage: win 1-3 to unlock');
  expect(hint).toContain('T Cell: coming soon');

  await winStage(page, '1-3');
  expect(await texts(page, 'Result')).toContain('NEW CELL UNLOCKED: Macrophage');

  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(async () => await texts(page, 'CharacterSelect'))
    .toEqual(
      expect.arrayContaining([
        'Close-range tank',
        '3-way spray, short range',
        'Q: Phagocytosis, swallow small enemies ahead; heal 1 heart if 2+',
      ]),
    );
});

test('Makrofag memakai sprite finalnya sendiri (bukan Neutrofil berwarna), di game dan pratinjau', async ({
  page,
}) => {
  await bootGame(page);
  await patchSave(page, { unlockedCharacters: ['neutrophil', 'macrophage'] });
  await startGame(page, '1-1', 'macrophage');
  const inGame = await page.evaluate(() => {
    const scene = window.__BD__!.game.scene.getScene('Game')!;
    const body = scene.children.list.find(
      (c) => (c as { texture?: { key: string } }).texture?.key === 'char_macrophage',
    ) as unknown as { isTinted: boolean; width: number } | undefined;
    return body ? { tinted: body.isTinted, width: body.width } : null;
  });
  expect(inGame).toEqual({ tinted: false, width: 32 });
  const neutrophilBody = await page.evaluate(() =>
    window
      .__BD__!.game.scene.getScene('Game')!
      .children.list.some(
        (c) => (c as { texture?: { key: string } }).texture?.key === 'char_neutrophil',
      ),
  );
  expect(neutrophilBody).toBe(false);

  await page.evaluate(() => window.__BD__!.goto('CharacterSelect'));
  await waitForScene(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => focusedButton(page, 'CharacterSelect')).toBe('btn:Makrofag');
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__BD__!.game.scene.getScene('CharacterSelect')!.children.list.some((c) => {
          const o = c as unknown as { texture?: { key: string }; visible?: boolean };
          return o.texture?.key === 'char_macrophage' && o.visible === true;
        }),
      ),
    )
    .toBe(true);
});
