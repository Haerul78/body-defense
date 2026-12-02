import { expect, test, type Page } from '@playwright/test';
import { bootGame, clickButton, collectErrors, waitForScene } from './helpers';

/** Phase F batch 3: Ensiklopedia Patogen, entri baru, dan fakta di layar hasil. */

const KINDS = ['bacil', 'coccus', 'influenza', 'sepsis', 'spore', 'splitter', 'influenzaPrime'];
const NAMES = [
  'Basil',
  'Kokus',
  'Virus Influenza',
  'Koloni Sepsis',
  'Spora Jamur',
  'Virus Pembelah',
  'Influenza Prime',
];

const setCodex = (page: Page, ids: string[]) =>
  page.evaluate(async (list) => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { codex: string[] }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.codex = list;
    });
  }, ids);

const codexInSave = (page: Page): Promise<string[]> =>
  page.evaluate(
    () =>
      (window.__BD__!.game.registry.get('saveManager') as { current: { codex: string[] } }).current
        .codex,
  );

interface Detail {
  /** Semua teks di scene (tombol daftar, hitungan, panel). */
  names: string[];
  /** Hanya teks di panel detail (wadah yang berisi sprite ilustrasi). */
  header: string[];
  facts: string[];
  sources: string;
  /** Batas bawah terendah teks panel detail. */
  bottom: number;
  panelBottom: number;
}

const detail = (page: Page): Promise<Detail> =>
  page.evaluate(() => {
    const scene = window.__BD__!.game.scene.getScene('Codex')!;
    type T = {
      type: string;
      name: string;
      text?: string;
      list?: T[];
      getBounds(): { bottom: number };
    };
    const top = scene.children.list as unknown as T[];
    const flat = top.flatMap((c) => (c.type === 'Container' ? (c.list ?? []) : [c]));
    // Tombol juga Container; panel detail adalah satu-satunya yang berisi Sprite.
    const panel = top.find(
      (c) => c.type === 'Container' && c.list?.some((i) => i.type === 'Sprite'),
    );
    const panelTexts = (panel?.list ?? []).filter((t) => t.type === 'Text');
    const named = (n: string) => panelTexts.filter((t) => t.name === n);
    return {
      names: flat.filter((t) => t.type === 'Text').map((t) => t.text ?? ''),
      header: panelTexts.map((t) => t.text ?? ''),
      facts: named('codex-fact').map((t) => t.text ?? ''),
      sources: named('codex-sources')[0]?.text ?? '',
      bottom: Math.max(0, ...panelTexts.map((t) => t.getBounds().bottom)),
      panelBottom: 186 + 284 / 2,
    };
  });

test('Ensiklopedia: entri terkunci tampil "???", yang terbuka menampilkan fakta bersumber', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await setCodex(page, ['bacil', 'sepsis']);
  await page.evaluate(() => window.__BD__!.goto('Codex'));
  await waitForScene(page, 'Codex');

  const d = await detail(page);
  expect(d.header).toContain('Basil');
  expect(d.names).toContain('2/7 entri terbuka');
  expect(d.facts).toHaveLength(3);
  expect(d.sources).toMatch(/^Sumber: 1 MedlinePlus \(2024\) · 2 CDC \(2025\) · 3 CDC \(2024\)$/);
  expect(d.names.filter((n) => n === '???')).toHaveLength(5);

  // Panah bawah ke entri terkunci (Kokus): hanya siluet dan petunjuk.
  // Tombol diproses Phaser pada frame berikutnya, jadi hasilnya ditunggu, bukan dibaca seketika.
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(async () => (await detail(page)).header.some((n) => n.startsWith('Kalahkan jenis ini')))
    .toBe(true);
  expect((await detail(page)).facts).toEqual([]);

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await detail(page)).header).toContain('Koloni Sepsis');
  expect((await detail(page)).sources).toContain('WHO');

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
  expect(errors).toEqual([]);
});

test('Ensiklopedia: semua teks muat di dalam panel untuk setiap entri', async ({ page }) => {
  await bootGame(page);
  await setCodex(page, KINDS);
  await page.evaluate(() => window.__BD__!.goto('Codex'));
  await waitForScene(page, 'Codex');
  for (let i = 0; i < KINDS.length; i++) {
    await expect.poll(async () => (await detail(page)).header, `entri ${i}`).toContain(NAMES[i]!);
    const d = await detail(page);
    expect(d.bottom, `${NAMES[i]}: teks melewati batas panel`).toBeLessThanOrEqual(d.panelBottom);
    await page.keyboard.press('ArrowDown');
  }
});

test('tiga tekanan panah yang cepat = tepat tiga langkah (Phaser bisa menggandakan event)', async ({
  page,
}) => {
  await bootGame(page);
  await setCodex(page, KINDS);
  await page.evaluate(() => window.__BD__!.goto('Codex'));
  await waitForScene(page, 'Codex');
  // Tiga tekanan beruntun di frame yang sama; sebelum perbaikan bisa terbaca 4-6 langkah.
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await detail(page)).header).toContain('Koloni Sepsis');
  await page.waitForTimeout(300);
  expect((await detail(page)).header).toContain('Koloni Sepsis');
});

test('Ensiklopedia dibuka dari layar judul dan kembali', async ({ page }) => {
  await bootGame(page);
  await clickButton(page, 'Title', 'Ensiklopedia');
  await waitForScene(page, 'Codex');
  await clickButton(page, 'Codex', 'Kembali');
  await waitForScene(page, 'Title');
});

test('kalahkan musuh pertama kali: entri baru tercatat, tampil di hasil, dan tersimpan', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await setCodex(page, []);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugKillAll();
    p.debugSpawn('bacil', 1);
    p.debugSpawn('coccus', 1);
    p.debugKillAll();
    p.endRun(true);
  });
  await waitForScene(page, 'Result');

  const shown = await page.evaluate(() =>
    window
      .__BD__!.game.scene.getScene('Result')!
      .children.list.map((c) => (c as { text?: string }).text ?? '')
      .filter(Boolean),
  );
  expect(shown).toContain('ENTRI BARU: Basil, Kokus');
  const fact = shown.find((t) => t.startsWith('Basil: '));
  expect(fact).toBeDefined();
  expect(shown.some((t) => t === 'Sumber: MedlinePlus (2024)')).toBe(true);
  expect((await codexInSave(page)).sort()).toEqual(['bacil', 'coccus']);

  // Run kedua: tidak ada entri baru, tetapi tetap ada fakta dari jenis yang dikalahkan.
  await clickButton(page, 'Result', 'Ulangi');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => {
    const p = window.__BD__!.play()!;
    p.debugSetInvincible(true);
    p.debugKillAll();
    p.debugSpawn('coccus', 1);
    p.debugKillAll();
    p.endRun(true);
  });
  await waitForScene(page, 'Result');
  const again = await page.evaluate(() =>
    window
      .__BD__!.game.scene.getScene('Result')!
      .children.list.map((c) => (c as { text?: string }).text ?? '')
      .filter(Boolean),
  );
  expect(again.some((t) => t.startsWith('ENTRI BARU'))).toBe(false);
  expect(again.some((t) => t.startsWith('Kokus: '))).toBe(true);
  expect(errors).toEqual([]);
});

test('mengalahkan boss membuka entri Koloni Sepsis', async ({ page }) => {
  await bootGame(page);
  await setCodex(page, []);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-3', startAtBoss: true }));
  await waitForScene(page, 'HUD');
  await page.waitForFunction(
    () =>
      (window.__BD__?.play()?.debugState() as { boss?: { mode: string } | null } | undefined)?.boss
        ?.mode === 'fight',
  );
  await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
  // Boss kebal saat transisi fase: tunggu ia kembali bertarung sebelum pukulan berikutnya.
  for (let phase = 0; phase < 2; phase++) {
    await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
    await page.waitForFunction(
      () =>
        (window.__BD__!.play()!.debugState() as { boss: { mode: string } }).boss.mode === 'fight',
      undefined,
      { timeout: 8000 },
    );
  }
  await page.evaluate(() => window.__BD__!.play()!.debugDamageBoss(999));
  await expect.poll(async () => codexInSave(page)).toContain('sepsis');
});
