import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, focusedButton, waitForScene } from './helpers';

/** Phase F batch 7: poles judul dan menu (latar bersama, gerak logo, pratinjau sel). */

const goto = async (page: Page, scene: string): Promise<void> => {
  await page.evaluate((k) => window.__BD__!.goto(k), scene);
  await waitForScene(page, scene);
  await page.waitForTimeout(150);
};

const setLang = (page: Page, lang: 'id' | 'en') =>
  page.evaluate(async (l) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { settings: { language: string }; codex: string[] }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.settings.language = l;
      d.codex = ['bacil', 'coccus', 'influenza', 'sepsis'];
    });
  }, lang);

const visibleTexts = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate((key) => {
    type Node = { type: string; text?: string; visible?: boolean; list?: Node[] };
    const flat = (nodes: Node[]): Node[] =>
      nodes.flatMap((n) => (n.type === 'Container' ? flat(n.list ?? []) : [n]));
    return flat(window.__BD__!.game.scene.getScene(key)!.children.list as unknown as Node[])
      .filter((n) => n.type === 'Text' && n.visible !== false)
      .map((n) => n.text ?? '');
  }, scene);

test('latar menu dibuat per layar dan listenernya dilepas (tidak menumpuk)', async ({ page }) => {
  const errors = collectErrors(page);
  await bootGame(page);
  const listeners = (scene: string) =>
    page.evaluate(
      (k) => window.__BD__!.game.scene.getScene(k)!.events.listenerCount('update'),
      scene,
    );
  await goto(page, 'Settings');
  const baseline = await listeners('Settings');
  expect(baseline).toBeGreaterThan(0); // latar + navigasi benar-benar terpasang
  for (let i = 0; i < 15; i++) {
    await page.evaluate(() => window.__BD__!.goto('Title'));
    await waitForScene(page, 'Title');
    await page.evaluate(() => window.__BD__!.goto('Settings'));
    await waitForScene(page, 'Settings');
  }
  expect(await listeners('Settings')).toBe(baseline);
  expect(errors).toEqual([]);
});

test('semua menu memakai latar bersama dengan sel darah redup di bawah isi', async ({ page }) => {
  await bootGame(page);
  for (const scene of [
    'Title',
    'CharacterSelect',
    'WorldMap',
    'Codex',
    'ImmuneMemory',
    'Settings',
  ]) {
    await goto(page, scene);
    const info = await page.evaluate((k) => {
      type N = { type: string; texture?: { key: string }; depth: number; alpha: number };
      const list = window.__BD__!.game.scene.getScene(k)!.children.list as unknown as N[];
      const cells = list.filter((n) => n.type === 'Sprite' && n.texture?.key === 'deco_rbc');
      const content = list.filter((n) => n.type === 'Container');
      return {
        cells: cells.length,
        maxAlpha: Math.max(0, ...cells.map((c) => c.alpha)),
        maxDepth: Math.max(-Infinity, ...cells.map((c) => c.depth)),
        contentMinDepth: Math.min(Infinity, ...content.map((c) => c.depth)),
      };
    }, scene);
    expect(info.cells, scene).toBeGreaterThanOrEqual(10);
    // Redup (tidak mengganggu teks) dan di bawah semua isi menu.
    expect(info.maxAlpha, scene).toBeLessThanOrEqual(0.3);
    expect(info.maxDepth, scene).toBeLessThan(info.contentMinDepth);
  }
});

test('logo judul bergerak pelan dan tetap di dekat posisinya (bukan kedip)', async ({ page }) => {
  await bootGame(page);
  const logoY = () =>
    page.evaluate(() => {
      const list = window.__BD__!.game.scene.getScene('Title')!.children.list as unknown as {
        type: string;
        text?: string;
        y: number;
      }[];
      return list.find((n) => n.type === 'Text' && n.text === 'BODY DEFENSE')!.y;
    });
  const samples: number[] = [];
  for (let i = 0; i < 12; i++) {
    samples.push(await logoY());
    await page.waitForTimeout(250);
  }
  expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.5); // bergerak
  for (const y of samples) expect(y).toBeGreaterThanOrEqual(64); // rentang kecil 64..67
  for (const y of samples) expect(y).toBeLessThanOrEqual(67.01);
  // Perubahan antar-sampel kecil: tidak melompat.
  for (let i = 1; i < samples.length; i++) {
    expect(Math.abs(samples[i]! - samples[i - 1]!)).toBeLessThan(2.5);
  }
});

for (const lang of ['id', 'en'] as const) {
  test(`label tombol muat di dalam tombol di semua layar (${lang})`, async ({ page }) => {
    test.setTimeout(60_000);
    await bootGame(page);
    await setLang(page, lang);
    const tooWide: string[] = [];
    for (const scene of [
      'Title',
      'CharacterSelect',
      'WorldMap',
      'Codex',
      'ImmuneMemory',
      'Settings',
    ]) {
      await goto(page, scene);
      tooWide.push(
        ...(await page.evaluate((k) => {
          type N = {
            type: string;
            name: string;
            width: number;
            list?: { type: string; text?: string; getBounds(): { width: number } }[];
          };
          const out: string[] = [];
          for (const c of window.__BD__!.game.scene.getScene(k)!.children.list as unknown as N[]) {
            if (c.type !== 'Container' || !c.name.startsWith('btn:')) continue;
            const label = c.list?.find((i) => i.type === 'Text');
            // 8 px cadangan untuk tepi 9-slice.
            if (label && label.getBounds().width > c.width - 8) out.push(`${k}: ${c.name}`);
          }
          return out;
        }, scene)),
      );
    }
    expect(tooWide).toEqual([]);
  });
}

test('pilih sel: pratinjau Neutrofil tampil saat difokuskan dan hilang di tombol lain', async ({
  page,
}) => {
  await bootGame(page);
  await setLang(page, 'id');
  await goto(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  expect(await focusedButton(page, 'CharacterSelect')).toBe('btn:Neutrofil');
  let texts = await visibleTexts(page, 'CharacterSelect');
  expect(texts).toContain('Seimbang');
  expect(texts).toContain('Menembakkan granula dengan cepat');
  expect(
    texts.some((t) => t.includes('Makrofag: menangkan 1-3') && t.includes('Sel T: menangkan 2-3')),
  ).toBe(true);

  await page.keyboard.press('ArrowDown'); // Makrofag & Sel T terkunci -> "Kembali"
  await expect.poll(() => focusedButton(page, 'CharacterSelect')).toBe('btn:Kembali');
  texts = await visibleTexts(page, 'CharacterSelect');
  expect(texts).not.toContain('Seimbang');
  await page.keyboard.press('ArrowUp');
  await expect
    .poll(async () => (await visibleTexts(page, 'CharacterSelect')).includes('Seimbang'))
    .toBe(true);

  await setLang(page, 'en');
  await goto(page, 'CharacterSelect');
  texts = await visibleTexts(page, 'CharacterSelect');
  expect(texts).toEqual(expect.arrayContaining(['Balanced', 'Fires granules rapidly']));
});
