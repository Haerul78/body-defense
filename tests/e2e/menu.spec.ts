import { expect, test, type Page } from '@playwright/test';
import {
  bootGame,
  collectErrors,
  focusedButton,
  installFakePad,
  PAD,
  padSet,
  padStick,
  padTap,
  skipWavesUntil,
  waitForScene,
} from './helpers';

/** Phase F batch 4: navigasi semua menu dengan keyboard dan gamepad (selain mouse). */

const focus = (page: Page, scene: string) => focusedButton(page, scene);
const waitFocus = (page: Page, scene: string, name: string) =>
  expect.poll(() => focus(page, scene), { message: `fokus di ${scene}` }).toBe(name);

test('Title: panah/WASD memindahkan fokus, berputar di ujung, Enter membuka, Esc kembali', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootGame(page);
  await waitFocus(page, 'Title', 'btn:Main');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'Title', 'btn:Ensiklopedia');
  await page.keyboard.press('s');
  await waitFocus(page, 'Title', 'btn:Memori Imun');
  await page.keyboard.press('s');
  await waitFocus(page, 'Title', 'btn:Pengaturan');
  await page.keyboard.press('ArrowUp');
  await waitFocus(page, 'Title', 'btn:Memori Imun');
  await page.keyboard.press('ArrowUp');
  await waitFocus(page, 'Title', 'btn:Ensiklopedia');
  await page.keyboard.press('ArrowUp');
  await waitFocus(page, 'Title', 'btn:Main');
  await page.keyboard.press('ArrowUp'); // berputar ke tombol terakhir
  await expect.poll(() => focus(page, 'Title')).not.toBe('btn:Main');

  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'Title', 'btn:Main');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'Title', 'btn:Ensiklopedia');
  await page.waitForTimeout(300); // lewat jeda pengaman Enter
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Codex');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
  expect(errors).toEqual([]);
});

test('seluruh alur Title -> pilih sel -> peta -> game hanya dengan keyboard', async ({ page }) => {
  await bootGame(page);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'CharacterSelect');
  // Makrofag & Sel T terkunci: dilewati, panah bawah langsung ke "Kembali".
  await waitFocus(page, 'CharacterSelect', 'btn:Neutrofil');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'CharacterSelect', 'btn:Kembali');
  await page.keyboard.press('ArrowUp');
  await waitFocus(page, 'CharacterSelect', 'btn:Neutrofil');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'WorldMap');
  await waitFocus(page, 'WorldMap', 'btn:1-1');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'WorldMap', 'btn:Kembali');

  await page.keyboard.press('Escape');
  await waitForScene(page, 'CharacterSelect');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'WorldMap');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
});

test('peta: fokus awal di stage terbuka yang belum dimenangkan', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(async () => {
    const save = window.__BD__!.game.registry.get('saveManager') as {
      update(fn: (d: { progress: Record<string, unknown> }) => void): Promise<void>;
    };
    await save.update((d) => {
      d.progress['1-1'] = { cleared: true, bestScore: 1, bestRank: 'S' };
    });
    window.__BD__!.goto('WorldMap');
  });
  await waitForScene(page, 'WorldMap');
  await waitFocus(page, 'WorldMap', 'btn:1-2');
  await page.keyboard.press('ArrowUp');
  await waitFocus(page, 'WorldMap', 'btn:1-1'); // stage yang sudah dimenangkan tetap bisa dipilih
});

test('Pengaturan: baris atas/bawah, kiri/kanan antara - dan +, Enter mengubah nilai', async ({
  page,
}) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Settings'));
  await waitForScene(page, 'Settings');
  const volume = () =>
    page.evaluate(
      () =>
        (
          window.__BD__!.game.registry.get('saveManager') as {
            current: { settings: { musicVolume: number; sfxVolume: number } };
          }
        ).current.settings,
    );
  const before = await volume();
  await page.waitForTimeout(300);
  // Fokus awal = "-" baris musik; kanan = "+", Enter menaikkan volume musik.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await volume()).musicVolume).toBeCloseTo(before.musicVolume + 0.1);
  // Turun satu baris: tetap di kolom "+", sekarang untuk SFX.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await volume()).sfxVolume).toBeCloseTo(before.sfxVolume + 0.1);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
});

test('Jeda: panah + Enter, Esc melanjutkan; "Ulangi" lewat keyboard', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await waitFocus(page, 'Pause', 'btn:Lanjutkan');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Game');

  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await page.keyboard.press('ArrowDown');
  await waitFocus(page, 'Pause', 'btn:Ulangi');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  expect(await page.evaluate(() => window.__BD__!.activeScenes().includes('Pause'))).toBe(false);
});

test('layar hasil: Enter segera setelah muncul diabaikan; panah kanan lalu Enter memilih', async ({
  page,
}) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => window.__BD__!.play()!.endRun(true));
  await waitForScene(page, 'Result');
  await waitFocus(page, 'Result', 'btn:Lanjut ke 1-2');
  // Pemain yang sedang menekan Enter/spasi saat layar berganti tidak boleh memilih tanpa sengaja.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__BD__!.activeScenes())).toContain('Result');

  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowRight');
  await waitFocus(page, 'Result', 'btn:Ulangi');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'HUD');
  await page.waitForFunction(() => window.__BD__?.play() != null);
  const stage = await page.evaluate(
    () => (window.__BD__!.play()!.debugState() as { stageId: string }).stageId,
  );
  expect(stage).toBe('1-1');
});

test('Ensiklopedia: fokus daftar = entri di panel, dan "Kembali" bisa dicapai dengan panah', async ({
  page,
}) => {
  await bootGame(page);
  await page.evaluate(() => window.__BD__!.goto('Codex'));
  await waitForScene(page, 'Codex');
  await waitFocus(page, 'Codex', 'btn:???');
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown'); // 7 entri, lalu Kembali
  await waitFocus(page, 'Codex', 'btn:Kembali');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Title');
});

test.describe('gamepad (palsu)', () => {
  test.beforeEach(async ({ page }) => {
    await installFakePad(page);
  });

  test('D-pad, stik, A, dan B menjalankan menu', async ({ page }) => {
    const errors = collectErrors(page);
    await bootGame(page);
    await waitFocus(page, 'Title', 'btn:Main');
    await padTap(page, PAD.DOWN);
    await waitFocus(page, 'Title', 'btn:Ensiklopedia');
    await padTap(page, PAD.UP);
    await waitFocus(page, 'Title', 'btn:Main');

    // Stik kiri ke bawah = langkah ke bawah (sekali per dorongan).
    await padStick(page, 0, 1);
    await waitFocus(page, 'Title', 'btn:Ensiklopedia');
    await padStick(page, 0, 0);

    await page.waitForTimeout(300);
    await padTap(page, PAD.A);
    await waitForScene(page, 'Codex');
    await padTap(page, PAD.B);
    await waitForScene(page, 'Title');
    expect(errors).toEqual([]);
  });

  test('arah yang ditahan berulang, dan dilepas berhenti', async ({ page }) => {
    await bootGame(page);
    await waitFocus(page, 'Title', 'btn:Main');
    // Catat waktu tiap perpindahan fokus di dalam halaman (bukan posisi akhir: daftar berputar,
    // dan polling dari luar terlalu kasar untuk mengukur jeda 120 ms).
    await page.evaluate(() => {
      const scene = window.__BD__!.game.scene.getScene('Title')!;
      const w = window as unknown as { __moves: number[] };
      w.__moves = [];
      scene.data.events.on('changedata-menuFocus', () => w.__moves.push(performance.now()));
    });
    const moves = () => page.evaluate(() => (window as unknown as { __moves: number[] }).__moves);
    await padSet(page, PAD.DOWN, true);
    await page.waitForTimeout(1000);
    await padSet(page, PAD.DOWN, false);
    // Game baru melihat tombol terlepas di frame berikutnya, sehingga satu pengulangan yang sudah
    // jatuh tempo masih bisa lolos; beri beberapa frame sebelum mencatat langkah selama ditahan.
    await page.waitForTimeout(150);
    const held = await moves();
    expect(held.length).toBeGreaterThanOrEqual(4);
    // Langkah pertama langsung; yang kedua menunggu jeda awal (350 ms), lalu tiap >= 120 ms.
    expect(held[1]! - held[0]!).toBeGreaterThanOrEqual(300);
    for (let i = 2; i < held.length; i++) {
      expect(held[i]! - held[i - 1]!, `jarak langkah ${i}`).toBeGreaterThanOrEqual(100);
    }
    await page.waitForTimeout(500);
    expect((await moves()).length).toBe(held.length); // dilepas = berhenti
  });

  test('tombol A yang masih ditahan saat layar berganti tidak memilih apa pun', async ({
    page,
  }) => {
    await bootGame(page);
    await page.waitForTimeout(300);
    await padSet(page, PAD.A, true); // "Main" -> pilih sel, A tetap ditahan
    await waitForScene(page, 'CharacterSelect');
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.__BD__!.activeScenes())).toContain('CharacterSelect');
    await padSet(page, PAD.A, false);
    await page.waitForTimeout(100);
    await padTap(page, PAD.A);
    await waitForScene(page, 'WorldMap');
  });

  test('layar upgrade: D-pad memindah fokus kartu, A memilih', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => window.__BD__!.goto('Game', { stageId: '1-1' }));
    await waitForScene(page, 'HUD');
    await page.waitForFunction(() => window.__BD__?.play() != null);
    await page.evaluate(() => window.__BD__!.play()!.debugSetInvincible(true));
    await skipWavesUntil(page, () => page.evaluate(() => window.__BD__!.upgradePick() !== null), {
      pickUpgrades: false,
    });
    const card = () =>
      page.evaluate(
        () =>
          (window.__BD__!.game.scene.getScene('UpgradePick') as unknown as { focus: number }).focus,
      );
    expect(await card()).toBe(0);
    await padTap(page, PAD.RIGHT);
    await expect.poll(card).toBe(1);
    await page.waitForTimeout(600); // jeda pengaman pilihan
    await padTap(page, PAD.A);
    await expect.poll(() => page.evaluate(() => window.__BD__!.upgradePick() !== null)).toBe(false);
    await waitForScene(page, 'Game');
    const upgrades = await page.evaluate(
      () => (window.__BD__!.play()!.debugState() as { upgrades: string[] }).upgrades,
    );
    expect(upgrades).toHaveLength(1);
  });
});
