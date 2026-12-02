import { appendFileSync, mkdirSync } from 'node:fs';
import { test, type Page } from '@playwright/test';

/**
 * Bot playtest (bukan bagian `npm run test:e2e`): memainkan stage lewat input virtual
 * dan mencatat hasil untuk menilai kesulitan. Jalankan: `npm run playtest:bot`.
 * Bot sengaja sederhana (pemain "rata-rata" yang tidak pernah lengah), jadi hasilnya
 * adalah sinyal kasar, bukan pengganti playtest manusia.
 *
 * Variabel lingkungan `BOT_META=max` memberi bot semua peningkatan Memori Imun pada tingkat maksimal
 * (pemain veteran); tanpa itu bot memulai dengan save kosong (pemain baru). Bot selalu memungut
 * power-up sementara yang lewat di dekatnya. `BOT_CHAR=macrophage` memainkan sel itu (bawaan: neutrophil).
 */

interface BotResult {
  stageId: string;
  seed: number;
  win: boolean;
  score: number;
  rank: string | null;
  bestCombo: number;
  waveReached: number;
  damageTaken: number;
  seconds: number;
  minFps: number;
  /** Upgrade yang dimiliki di akhir run. */
  upgrades: string[];
  /** Tingkat Memori Imun yang dipakai bot: 'none' atau 'max'. */
  meta: string;
  /** Sel imun yang dimainkan bot. */
  character: string;
  /** Berapa kali tiap power-up sementara diaktifkan (diambil atau diperbarui). */
  powerups: Record<string, number>;
  /** null bila stage tidak sampai ke boss. */
  boss: { maxPhase: number; hpLeft: number; seconds: number; heartsLost: number } | null;
}

async function playStage(page: Page, stageId: string, seed: number): Promise<BotResult> {
  await page.goto('/');
  await page.waitForFunction(() => window.__BD__?.ready === true);
  await page.waitForFunction(() => window.__BD__?.activeScenes().includes('Title') ?? false);
  const meta = process.env.BOT_META === 'max' ? 'max' : 'none';
  const character = process.env.BOT_CHAR ?? 'neutrophil';
  if (meta === 'max') {
    await page.evaluate(async () => {
      const save = window.__BD__!.game.registry.get('saveManager') as {
        update(fn: (d: { perks: Record<string, number> }) => void): Promise<void>;
      };
      await save.update((d) => {
        // Melebihi batas sengaja: tingkat dibatasi ke maksimum oleh logika game.
        d.perks = { fireRate: 5, moveSpeed: 5, dashCooldown: 5, magnet: 3, hitInvuln: 5 };
      });
    });
  }
  await page.evaluate(
    ([id, s, c]) => {
      const w = window as unknown as { __botResult?: unknown };
      w.__botResult = undefined;
      const bus = window.__BD__!.game.registry.get('events') as {
        on(e: string, fn: (r: unknown) => void): void;
      };
      bus.on('game:over', (r) => (w.__botResult = r));
      window.__BD__!.goto('Game', { stageId: id, seed: s, characterId: c });
    },
    [stageId, seed, character] as const,
  );
  await page.waitForFunction(() => window.__BD__?.play() != null);

  // Otak bot berjalan di halaman agar reaksinya tidak tertahan round-trip Playwright.
  // `BOT_TRACE=1`: cetak keadaan bot tiap 10 detik game (untuk mencari run yang macet).
  const trace = process.env.BOT_TRACE === '1';
  if (trace) page.on('console', (m) => m.text().startsWith('[bot]') && console.log(m.text()));
  await page.evaluate(
    ([runSeed, withTrace]) => {
      type P = { x: number; y: number };
      type S = {
        player: P;
        enemyPositions: P[];
        enemyBulletPositions: P[];
        pickupPositions: (P & { kind: string })[];
        hp: number;
        maxHp: number;
        shield: boolean;
        dashReady: boolean;
        ended: boolean;
        wave: number;
        damageTaken: number;
        elapsedMs: number;
        fps: number;
        upgrades: string[];
        powerups: { kind: string; leftMs: number }[];
        boss:
          | (P & { radius: number; hp: number; phase: number; mode: string; step: string | null })
          | null;
      };
      const w = window as unknown as {
        __botLast?: S;
        __botMinFps?: number;
        __botTimer?: number;
        __botBoss?: { maxPhase: number; hpLeft: number; startMs: number; startDamage: number };
        __botPower?: Record<string, number>;
      };
      w.__botBoss = undefined;
      w.__botPower = {};
      const prevLeft: Record<string, number> = {};
      // Pilihan upgrade bergilir menurut seed: seperti pemain tanpa strategi khusus.
      let picks = runSeed;
      w.__botMinFps = 999;
      let lastTrace = -1;
      const ARENA = { l: 16, t: 16, r: 624, b: 344 };
      w.__botTimer = window.setInterval(() => {
        const picker = window.__BD__!.upgradePick();
        if (picker) {
          if (picker.choose(picks % picker.optionIds().length)) picks++;
          return;
        }
        const play = window.__BD__!.play();
        if (!play) return;
        const s = play.debugState() as unknown as S;
        w.__botLast = s;
        if (withTrace && Math.floor(s.elapsedMs / 10_000) !== lastTrace) {
          lastTrace = Math.floor(s.elapsedMs / 10_000);
          const st = s as unknown as Record<string, unknown>;
          console.log(
            '[bot]',
            JSON.stringify({
              t: Math.round(s.elapsedMs / 1000),
              wave: s.wave,
              hp: s.hp,
              enemies: s.enemyPositions.length,
              kinds: st.enemyKinds,
              player: s.player,
              boss: s.boss ? { hp: s.boss.hp, phase: s.boss.phase, mode: s.boss.mode } : null,
              bullets: s.enemyBulletPositions.length,
            }),
          );
        }
        if (s.elapsedMs > 3000 && s.fps > 0) w.__botMinFps = Math.min(w.__botMinFps!, s.fps);
        // Aktivasi power-up: sisa waktu naik (baru diambil atau disegarkan).
        for (const a of s.powerups) {
          if (a.leftMs > (prevLeft[a.kind] ?? 0) + 500) {
            w.__botPower![a.kind] = (w.__botPower![a.kind] ?? 0) + 1;
          }
          prevLeft[a.kind] = a.leftMs;
        }
        for (const k of Object.keys(prevLeft)) {
          if (!s.powerups.some((a) => a.kind === k)) prevLeft[k] = 0;
        }
        if (s.ended) {
          play.debugSetVirtualInput(null);
          return;
        }
        const p = s.player;
        const dist = (a: P) => Math.hypot(a.x - p.x, a.y - p.y);
        let nearest: P | null = null;
        for (const e of s.enemyPositions) if (!nearest || dist(e) < dist(nearest)) nearest = e;

        const boss = s.boss && s.boss.mode !== 'dead' ? s.boss : null;
        if (s.boss) {
          w.__botBoss ??= {
            maxPhase: 1,
            hpLeft: s.boss.hp,
            startMs: s.elapsedMs,
            startDamage: s.damageTaken,
          };
          w.__botBoss.maxPhase = Math.max(w.__botBoss.maxPhase, s.boss.phase);
          w.__botBoss.hpLeft = s.boss.hp;
        }
        /** Jarak ke tepi tubuh boss. */
        const bossGap = boss ? dist(boss) - boss.radius : Infinity;

        let mx = 0;
        let my = 0;
        const push = (from: P, radius: number, weight: number) => {
          const d = dist(from);
          if (d > 0 && d < radius) {
            const f = (weight * (radius - d)) / radius;
            mx += ((p.x - from.x) / d) * f;
            my += ((p.y - from.y) / d) * f;
          }
        };
        for (const e of s.enemyPositions) push(e, 110, 1.2);
        if (boss) {
          push(boss, boss.radius + 90, 2);
          // Garis dash terlihat: menyingkir ke samping, ke arah tengah arena.
          if (boss.step === 'dash' || (boss.step === 'telegraph' && bossGap < 200)) {
            const d = dist(boss) || 1;
            let sx = -(p.y - boss.y) / d;
            let sy = (p.x - boss.x) / d;
            if (sx * (320 - p.x) + sy * (180 - p.y) < 0) {
              sx = -sx;
              sy = -sy;
            }
            mx += sx * 0.8;
            my += sy * 0.8;
          }
        }
        for (const b of s.enemyBulletPositions) push(b, 60, 2.5);
        // Dinding: dorong kembali ke tengah bila terlalu dekat tepi.
        const wall = 50;
        if (p.x - ARENA.l < wall) mx += 1.5;
        if (ARENA.r - p.x < wall) mx -= 1.5;
        if (p.y - ARENA.t < wall) my += 1.5;
        if (ARENA.b - p.y < wall) my -= 1.5;
        // Item: sayur bila HP kurang, barbel bila belum berperisai, power-up sementara selalu.
        for (const it of s.pickupPositions) {
          const timed = it.kind === 'vitaminC' || it.kind === 'antibody' || it.kind === 'fever';
          const want =
            (it.kind === 'sayur' && s.hp < s.maxHp) || (it.kind === 'barbel' && !s.shield) || timed;
          if (want) {
            const d = dist(it) || 1;
            mx += ((it.x - p.x) / d) * 1.0;
            my += ((it.y - p.y) / d) * 1.0;
          }
        }
        // Tidak ada ancaman dekat: mendekati musuh terdekat agar masuk jangkauan tembak (170 px).
        // Musuh dekat didahulukan; selebihnya tembak boss.
        const target: P | null = boss && (!nearest || dist(nearest) > 90) ? boss : nearest;
        const targetGap = target === null ? Infinity : target === boss ? bossGap : dist(target);
        if (target && Math.hypot(mx, my) < 0.2 && targetGap > 140) {
          mx += ((target.x - p.x) / dist(target)) * 0.8;
          my += ((target.y - p.y) / dist(target)) * 0.8;
        }
        const len = Math.hypot(mx, my);
        const moveX = len > 0.15 ? mx / len : 0;
        const moveY = len > 0.15 ? my / len : 0;

        const aim = target ? { x: target.x - p.x, y: target.y - p.y } : { x: 1, y: 0 };
        play.debugSetVirtualInput({
          moveX,
          moveY,
          aimX: aim.x,
          aimY: aim.y,
          fire: target !== null,
        });

        const danger =
          s.enemyPositions.some((e) => dist(e) < 24) ||
          s.enemyBulletPositions.some((b) => dist(b) < 22) ||
          bossGap < 20;
        if (danger && s.dashReady && (moveX !== 0 || moveY !== 0)) play.debugPress('dash');
      }, 33);
    },
    [seed, trace] as const,
  );

  await page.waitForFunction(
    () => (window as unknown as { __botResult?: unknown }).__botResult !== undefined,
    undefined,
    { timeout: 300_000, polling: 500 },
  );
  return page.evaluate(
    ([id, s, metaLevel, charId]) => {
      const w = window as unknown as {
        __botResult: { win: boolean; score: number; rank: string | null; bestCombo: number };
        __botLast: { wave: number; damageTaken: number; elapsedMs: number; upgrades: string[] };
        __botPower: Record<string, number>;
        __botMinFps: number;
        __botTimer: number;
        __botBoss?: { maxPhase: number; hpLeft: number; startMs: number; startDamage: number };
      };
      window.clearInterval(w.__botTimer);
      return {
        stageId: id,
        seed: s,
        win: w.__botResult.win,
        score: w.__botResult.score,
        rank: w.__botResult.rank,
        bestCombo: w.__botResult.bestCombo,
        waveReached: w.__botLast.wave,
        damageTaken: w.__botLast.damageTaken,
        seconds: Math.round(w.__botLast.elapsedMs / 1000),
        minFps: w.__botMinFps,
        upgrades: w.__botLast.upgrades,
        meta: metaLevel,
        character: charId,
        powerups: w.__botPower,
        boss: w.__botBoss
          ? {
              maxPhase: w.__botBoss.maxPhase,
              // Hasil menang dikirim setelah boss mati; sampel terakhir bisa tertinggal.
              hpLeft: w.__botResult.win ? 0 : w.__botBoss.hpLeft,
              seconds: Math.round((w.__botLast.elapsedMs - w.__botBoss.startMs) / 1000),
              heartsLost: w.__botLast.damageTaken - w.__botBoss.startDamage,
            }
          : null,
      };
    },
    [stageId, seed, meta, character] as const,
  );
}

const RUNS: [stageId: string, seed: number][] = [];
// `BOT_WORLD=2` memainkan World 2 (Paru-paru); bawaan World 1.
const WORLD_STAGES =
  process.env.BOT_WORLD === '2'
    ? ([
        ['2-1', 2101],
        ['2-2', 2102],
        ['2-3', 2103],
      ] as const)
    : ([
        ['1-1', 1101],
        ['1-2', 1102],
        ['1-3', 1103],
      ] as const);
for (const [stageId, base] of WORLD_STAGES) {
  for (let i = 0; i < 3; i++) RUNS.push([stageId, base + i * 1000]);
}

for (const [stageId, seed] of RUNS) {
  test(`bot ${stageId} seed ${seed}`, async ({ page }) => {
    const r = await playStage(page, stageId, seed);
    mkdirSync('test-results', { recursive: true });
    appendFileSync(
      `test-results/bot-playtest-${r.character}-${r.meta}.jsonl`,
      JSON.stringify(r) + '\n',
    );
    console.log(JSON.stringify(r));
  });
}
