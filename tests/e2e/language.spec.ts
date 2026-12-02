import { expect, test, type Page } from '@playwright/test';
import { bootGame, collectErrors, focusedButton, skipWavesUntil, waitForScene } from './helpers';

/** Phase F batch 6: bahasa Inggris (id/en) di seluruh layar. */

type Lang = 'id' | 'en';

const setLang = (page: Page, lang: Lang) =>
  page.evaluate(async (l) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { settings: { language: string }; codex: string[] }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.settings.language = l;
      d.codex = ['bacil', 'coccus', 'influenza', 'sepsis'];
    });
  }, lang);

interface TextInfo {
  text: string;
  left: number;
  right: number;
  bottom: number;
}

/** Semua teks di scene (termasuk label tombol di dalam Container) beserta batasnya. */
const textsOf = (page: Page, scene: string): Promise<TextInfo[]> =>
  page.evaluate((key) => {
    type Node = {
      type: string;
      text?: string;
      list?: Node[];
      visible?: boolean;
      getBounds(): { left: number; right: number; bottom: number };
    };
    const flat = (nodes: Node[]): Node[] =>
      nodes.flatMap((n) => (n.type === 'Container' ? flat(n.list ?? []) : [n]));
    const root = window.__BD__!.game.scene.getScene(key)!.children.list as unknown as Node[];
    return flat(root)
      .filter((n) => n.type === 'Text' && n.visible !== false && (n.text ?? '') !== '')
      .map((n) => {
        const b = n.getBounds();
        return { text: n.text ?? '', left: b.left, right: b.right, bottom: b.bottom };
      });
  }, scene);

const goto = async (page: Page, scene: string): Promise<void> => {
  await page.evaluate((k) => window.__BD__!.goto(k), scene);
  await waitForScene(page, scene);
  await page.waitForTimeout(150);
};

/** Teks yang memang sama di kedua bahasa (nama diri, angka, istilah game, menu dev). */
const NEUTRAL = [
  /^BODY DEFENSE$/,
  /^[-+]$/,
  /^RANK [SABC]$/,
  /^WAVE \d+\/\d+$/,
  /^COMBO \d+ {2}x\d+$/,
  /^BOSS$/,
  /^(< )?World \d+( >)?$/,
  /^Influenza Prime$/,
  /^1-[123]$/,
  /^\d+$/,
  /^\?\?\?$/,
  /^Asset Preview$/,
  /^Tes Boss$/,
  /^Dengar Audio$/,
  /^Virus$/,
  /^SFX +: \d+%$/,
];

/** Layar yang diperiksa; tiap lambda menyiapkan layar lalu mengembalikan nama scene yang dibaca. */
type Visit = (page: Page) => Promise<string[]>;

const VISITS: Record<string, Visit> = {
  Title: async (p) => (await goto(p, 'Title'), ['Title']),
  CharacterSelect: async (p) => (await goto(p, 'CharacterSelect'), ['CharacterSelect']),
  WorldMap: async (p) => (await goto(p, 'WorldMap'), ['WorldMap']),
  Codex: async (p) => (await goto(p, 'Codex'), ['Codex']),
  ImmuneMemory: async (p) => (await goto(p, 'ImmuneMemory'), ['ImmuneMemory']),
  Settings: async (p) => (await goto(p, 'Settings'), ['Settings']),
  'Game + HUD + Pause': async (p) => {
    await p.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
    await waitForScene(p, 'Game');
    await p.waitForTimeout(300);
    await p.evaluate(() => window.__BD__!.play()!.debugPress('pause'));
    await waitForScene(p, 'Pause');
    await p.waitForTimeout(150);
    return ['Game', 'HUD', 'Pause'];
  },
  UpgradePick: async (p) => {
    await p.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
    await waitForScene(p, 'Game');
    await expect
      .poll(
        async () => {
          await p.evaluate(() => window.__BD__!.play()?.debugSkipWave());
          return p.evaluate(() => window.__BD__!.upgradePick() !== null);
        },
        { timeout: 30_000, intervals: [300] },
      )
      .toBe(true);
    await p.waitForTimeout(150);
    return ['UpgradePick'];
  },
  Result: async (p) => {
    await p.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
    await waitForScene(p, 'Game');
    await p.evaluate(() => {
      const g = window.__BD__!.play()!;
      g.debugSpawn('bacil', 5);
      g.debugKillAll();
      g.endRun(true);
    });
    await waitForScene(p, 'Result');
    await p.waitForTimeout(200);
    return ['Result'];
  },
};

test('Pengaturan: bahasa berganti, layar dibangun ulang, fokus tetap, dan tersimpan', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await goto(page, 'Settings');
  expect((await textsOf(page, 'Settings')).map((t) => t.text)).toContain(
    'Bahasa : Bahasa Indonesia',
  );
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('id');

  await page.waitForTimeout(300); // jeda pengaman Enter
  // 4 baris turun lalu ke tombol "+" baris bahasa: dari "-" pertama, 8 langkah bawah di kolom, lalu kanan.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => focusedButton(page, 'Settings')).toBe('btn:+');
  await page.keyboard.press('Enter');

  await expect
    .poll(async () => (await textsOf(page, 'Settings')).map((t) => t.text))
    .toContain('Language : English');
  const after = (await textsOf(page, 'Settings')).map((t) => t.text);
  expect(after).toContain('Settings');
  expect(after).toContain('Back');
  expect(await focusedButton(page, 'Settings')).toBe('btn:+'); // bukan kembali ke tombol pertama
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  expect(
    await page.evaluate(
      () =>
        (
          window.__BD__!.game.registry.get('saveManager') as {
            current: { settings: { language: string } };
          }
        ).current.settings.language,
    ),
  ).toBe('en');

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
  expect((await textsOf(page, 'Title')).map((t) => t.text)).toContain('Play');
  expect(errors).toEqual([]);
});

test('bahasa bertahan setelah halaman dimuat ulang', async ({ page }) => {
  await bootGame(page);
  await setLang(page, 'en');
  await bootGame(page);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  expect((await textsOf(page, 'Title')).map((t) => t.text)).toEqual(
    expect.arrayContaining(['Play', 'Codex', 'Immune Memory', 'Settings']),
  );
});

test('tidak ada teks yang tertinggal berbahasa Indonesia di layar mana pun', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await bootGame(page);
  const untranslated: string[] = [];
  const raw: string[] = [];

  for (const [label, visit] of Object.entries(VISITS)) {
    const seen: Record<Lang, string[]> = { id: [], en: [] };
    for (const lang of ['id', 'en'] as const) {
      await setLang(page, lang);
      const scenes = await visit(page);
      for (const s of scenes) seen[lang].push(...(await textsOf(page, s)).map((t) => t.text));
    }
    const idSet = new Set(seen.id);
    for (const text of new Set(seen.en)) {
      if (/\{\w+\}/.test(text)) raw.push(`${label}: penanda tak terisi: ${text}`);
      if (idSet.has(text) && !NEUTRAL.some((re) => re.test(text))) {
        untranslated.push(`${label}: "${text}"`);
      }
    }
    // Bahasa Indonesia tetap utuh: tidak ada kunci mentah yang bocor ("title.play" dst.).
    for (const text of idSet) {
      if (/^[a-z]+\.[\w.-]+$/.test(text)) raw.push(`${label}: kunci mentah: ${text}`);
    }
  }
  expect(raw).toEqual([]);
  expect(untranslated).toEqual([]);
  expect(errors).toEqual([]);
});

test('teks bahasa Inggris tidak keluar dari layar 640x360', async ({ page }) => {
  test.setTimeout(120_000);
  await bootGame(page);
  await setLang(page, 'en');
  const outside: string[] = [];
  for (const [label, visit] of Object.entries(VISITS)) {
    for (const s of await visit(page)) {
      for (const t of await textsOf(page, s)) {
        if (t.left < 0 || t.right > 640 || t.bottom > 360) {
          outside.push(`${label}: "${t.text}" [${Math.round(t.left)}..${Math.round(t.right)}]`);
        }
      }
    }
  }
  expect(outside).toEqual([]);
});

test('Ensiklopedia dan layar hasil memakai teks Inggris dengan sumber yang sama', async ({
  page,
}) => {
  await bootGame(page);
  await setLang(page, 'en');
  await goto(page, 'Codex');
  const codex = (await textsOf(page, 'Codex')).map((t) => t.text);
  expect(codex).toContain('Pathogen Codex');
  expect(codex).toContain('Bacillus');
  expect(codex.some((t) => t.startsWith('1. Under a microscope'))).toBe(true);
  // Sumber tetap lembaga dan tahun yang sama.
  expect(codex).toContain('Sources: 1 MedlinePlus (2024) · 2 CDC (2025) · 3 CDC (2024)');

  await VISITS.Result!(page);
  const result = (await textsOf(page, 'Result')).map((t) => t.text);
  expect(result).toContain('ORGAN RESTORED!');
  expect(result.some((t) => /^\+\d+ Immune Memory \(balance \d+\)$/.test(t))).toBe(true);
  expect(result).toContain('Retry');
  expect(result.some((t) => t.startsWith('Source: '))).toBe(true);
});

test('nama upgrade dan boss mengikuti bahasa di dalam game', async ({ page }) => {
  await bootGame(page);
  await setLang(page, 'en');
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-3', startAtBoss: true }));
  await waitForScene(page, 'Game');
  const boss = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const timer = setInterval(() => {
          const hud = window.__BD__!.game.scene.getScene('HUD');
          const texts = (hud?.children.list as unknown as { type: string; text?: string }[]) ?? [];
          const name = texts.find((t) => t.type === 'Text' && t.text === 'SEPSIS COLONY');
          if (name) {
            clearInterval(timer);
            resolve(name.text!);
          }
        }, 50);
      }),
  );
  expect(boss).toBe('SEPSIS COLONY');
  await page.evaluate(() => window.__BD__!.play()!.debugGrantUpgrade('fireRate'));
  expect(
    await page.evaluate(
      () => (window.__BD__!.play()!.debugState() as unknown as { upgrades: string[] }).upgrades,
    ),
  ).toEqual(['Rapid Fire']);
});

test('teks banner di dalam game mengikuti bahasa (arus, fase, tanpa luka, upgrade, hasil)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await bootGame(page);
  await setLang(page, 'en');
  await page.evaluate(() => {
    const bus = window.__BD__!.game.registry.get('events') as {
      on(e: string, fn: (text: string) => void): void;
    };
    const log: string[] = [];
    (window as unknown as { __banners: string[] }).__banners = log;
    bus.on('hud:banner', (text) => log.push(text));
  });
  const banners = () =>
    page.evaluate(() => [...(window as unknown as { __banners: string[] }).__banners]);

  // Wave tanpa luka + upgrade.
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.play()!.debugGrantUpgrade('fireRate'));
  await skipWavesUntil(page, async () => (await banners()).includes('NO DAMAGE +500'));
  expect(await banners()).toContain('RAPID FIRE');

  // Arus deras di stage 1-2.
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-2' }));
  await waitForScene(page, 'Game');
  await page.evaluate(() => window.__BD__!.play()!.debugSetCurrentTime(7100));
  await expect.poll(banners).toContain('>>> STRONG CURRENT >>>');

  // Boss: nama dan pergantian fase.
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-3', startAtBoss: true }));
  await waitForScene(page, 'Game');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window.__BD__!.play()!.debugState() as unknown as { boss: { mode: string } | null }).boss
            ?.mode,
      ),
    )
    .toBe('fight');
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  await expect.poll(banners).toEqual(expect.arrayContaining(['SEPSIS COLONY', 'PHASE 2']));

  await page.evaluate(() => window.__BD__!.endRun(true));
  await expect.poll(banners).toContain('ORGAN RESTORED!');

  // Tidak satu pun banner yang tersisa berbahasa Indonesia atau berupa kunci mentah.
  const all = await banners();
  for (const text of all) {
    expect(text, text).not.toMatch(
      /ARUS|FASE|TANPA|PULIH|MENYEBAR|KOLONI|^[a-z]+\.[\w.-]+$|\{\w+\}/,
    );
  }
  expect(errors).toEqual([]);
});
