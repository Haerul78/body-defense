/**
 * Screenshot dan GIF cuplikan untuk halaman rilis (Phase H), diambil dari BUILD PRODUKSI.
 * Permainan digerakkan bot sederhana lewat input virtual; pemain dibuat kebal.
 * Keluaran di release/media/ (tidak di-commit; buat ulang kapan saja).
 *
 * Jalankan: npm run release:media   (butuh ffmpeg di PATH untuk GIF)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const OUT = 'release/media';
const PORT = 4175;

const server = await preview({ preview: { port: PORT, strictPort: true } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(`http://localhost:${PORT}/?debug`);
await page.waitForFunction(() => window.__BD__?.activeScenes().includes('Title') ?? false);

// Progres penuh (hanya di browser sementara ini) agar semua sel, world, dan entri tampil.
await page.evaluate(async () => {
  const save = window.__BD__!.game.registry.get('saveManager') as {
    update(fn: (d: Record<string, unknown>) => void): Promise<void>;
  };
  await save.update((d) => {
    d.progress = Object.fromEntries(
      ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3'].map((id) => [
        id,
        { cleared: true, bestScore: 30000, bestRank: 'A' },
      ]),
    );
    d.unlockedCharacters = ['neutrophil', 'macrophage', 'tcell'];
    d.codex = ['bacil', 'coccus', 'influenza', 'sepsis', 'spore', 'splitter', 'influenzaPrime'];
  });
});

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const shot = async (name: string): Promise<void> => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${OUT}/${name}.png`);
};

const open = async (scene: string, data: object = {}): Promise<void> => {
  await page.evaluate(([s, d]) => window.__BD__!.goto(s as string, d as object), [scene, data]);
  await page.waitForFunction((s) => window.__BD__!.activeScenes().includes(s), scene);
  await page.waitForTimeout(800);
};

/** Bot sederhana: menjaga jarak dari musuh dan peluru, menembak yang terdekat (boss bila jauh). */
const play = async (data: object): Promise<void> => {
  await page.evaluate((d) => window.__BD__!.goto('Game', d), data);
  await page.waitForFunction(() => window.__BD__?.play() != null);
  await page.evaluate(() => {
    type P = { x: number; y: number };
    const w = window as unknown as { __bot?: number };
    window.clearInterval(w.__bot);
    window.__BD__!.play()!.debugSetInvincible(true);
    w.__bot = window.setInterval(() => {
      const g = window.__BD__!.play();
      if (!g) return;
      const s = g.debugState() as unknown as {
        player: P;
        enemyPositions: P[];
        enemyBulletPositions: P[];
        boss: (P & { mode: string }) | null;
      };
      const p = s.player;
      const dist = (a: P): number => Math.hypot(a.x - p.x, a.y - p.y) || 1;
      // Tarikan lembut ke titik yang berputar pelan agar pemain tetap di tengah dan bergerak.
      const t = performance.now() / 1400;
      let mx = (320 + Math.cos(t) * 130 - p.x) / 90;
      let my = (180 + Math.sin(t) * 70 - p.y) / 90;
      const threats: [P[], number, number][] = [
        [s.enemyPositions, 90, 2],
        [s.enemyBulletPositions, 50, 3],
        [s.boss ? [s.boss] : [], 150, 3],
      ];
      for (const [list, radius, weight] of threats)
        for (const e of list) {
          const d = dist(e);
          if (d >= radius) continue;
          mx += ((p.x - e.x) / d) * weight * (1 - d / radius);
          my += ((p.y - e.y) / d) * weight * (1 - d / radius);
        }
      const near = [...s.enemyPositions].sort((a, b) => dist(a) - dist(b))[0];
      const boss = s.boss && s.boss.mode !== 'dead' ? s.boss : null;
      const target = boss && (!near || dist(near) > 90) ? boss : near;
      const len = Math.max(1, Math.hypot(mx, my));
      g.debugSetVirtualInput({
        moveX: mx / len,
        moveY: my / len,
        aimX: target ? target.x - p.x : 1,
        aimY: target ? target.y - p.y : 0,
        fire: target !== undefined,
      });
    }, 33);
  });
};

const stopBot = (): Promise<void> =>
  page.evaluate(() => window.clearInterval((window as unknown as { __bot?: number }).__bot));

const fighting = (): Promise<unknown> =>
  page.waitForFunction(
    () =>
      (window.__BD__!.play()?.debugState() as unknown as { boss: { mode: string } | null } | null)
        ?.boss?.mode === 'fight',
  );

// ---- Screenshot ----
await open('Title');
await shot('01-judul');
await open('CharacterSelect');
await shot('02-pilih-sel');
await open('WorldMap');
await shot('03-peta');

/** Musuh tambahan agar bidikan ramai; ditunggu sampai selesai muncul. */
const crowd = async (): Promise<void> => {
  await page.evaluate(() => {
    const g = window.__BD__!.play()!;
    g.debugSpawn('bacil', 4);
    g.debugSpawn('coccus', 5);
    g.debugSpawn('influenza', 2);
  });
  await page.waitForTimeout(1300);
};

await play({ stageId: '1-1', seed: 7 });
await page.waitForTimeout(8000);
await crowd();
await shot('04-pembuluh-darah');
await stopBot();
for (let i = 0; i < 40; i++) {
  if (await page.evaluate(() => window.__BD__!.upgradePick() !== null)) break;
  await page.evaluate(() => window.__BD__!.play()?.debugSkipWave());
  await page.waitForTimeout(300);
}
await page.waitForTimeout(800);
await shot('05-upgrade');

await play({ stageId: '1-3', startAtBoss: true, seed: 7 });
await fighting();
await page.waitForTimeout(7000);
await shot('06-boss-sepsis');
await stopBot();

await play({ stageId: '2-2', characterId: 'macrophage', seed: 11 });
await page.waitForTimeout(9000);
await crowd();
// Banner "napas dalam" muncul saat siklus 2-2 masuk fase peringatan (setelah 6 detik).
await page.evaluate(() => window.__BD__!.play()!.debugSetBreathTime(5800));
await page.waitForTimeout(500);
await shot('07-paru-paru');
await stopBot();

await play({ stageId: '2-3', startAtBoss: true, characterId: 'tcell', seed: 13 });
await fighting();
await page.waitForTimeout(7000);
await shot('08-boss-influenza');
await stopBot();

await open('Codex');
await shot('09-ensiklopedia');

// ---- GIF: tiga potongan 4 detik, direkam langsung dari kanvas 640×360 ----
const clip = async (data: object, boss: boolean, warmupMs: number): Promise<Buffer> => {
  await play(data);
  if (boss) await fighting();
  await page.waitForTimeout(warmupMs);
  const base64 = await page.evaluate(async () => {
    const stream = document.querySelector('canvas')!.captureStream(30);
    const rec = new MediaRecorder(stream, {
      mimeType: 'video/webm',
      videoBitsPerSecond: 12_000_000,
    });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start();
    await new Promise((r) => setTimeout(r, 4000));
    rec.stop();
    await stopped;
    const url = await new Promise<string>((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result as string);
      fr.readAsDataURL(new Blob(chunks));
    });
    return url.slice(url.indexOf(',') + 1);
  });
  await stopBot();
  return Buffer.from(base64, 'base64');
};

const clips = [
  await clip({ stageId: '1-2', seed: 7 }, false, 8000),
  await clip({ stageId: '1-3', startAtBoss: true, seed: 7 }, true, 5500),
  await clip({ stageId: '2-3', startAtBoss: true, characterId: 'tcell', seed: 13 }, true, 5500),
];
await browser.close();
server.httpServer.close();

const inputs = clips.flatMap((buf, i) => {
  const file = `${OUT}/clip-${i + 1}.webm`;
  writeFileSync(file, buf);
  return ['-i', file];
});
const GIF = `${OUT}/cuplikan.gif`;
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...inputs,
  '-filter_complex',
  '[0:v]fps=15[a];[1:v]fps=15[b];[2:v]fps=15[c];[a][b][c]concat=n=3:v=1,' +
    'scale=640:360:flags=neighbor,split[x][y];[x]palettegen=max_colors=96:stats_mode=diff[p];' +
    '[y][p]paletteuse=dither=none:diff_mode=rectangle',
  GIF,
]);
for (let i = 1; i <= clips.length; i++) rmSync(`${OUT}/clip-${i}.webm`);
console.log(`${GIF} (${(statSync(GIF).size / 1e6).toFixed(2)} MB)`);

if (errors.length > 0) {
  console.error('Error konsol selama perekaman:', errors);
  process.exit(1);
}
process.exit(0);
