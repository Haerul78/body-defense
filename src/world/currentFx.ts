import type * as Phaser from 'phaser';
import type { CurrentState } from '../core/current';
import { mulberry32, randRange } from '../core/rng';

const STREAKS = 28;
const DEPTH = 0.6;

/**
 * Visual arus darah: panah peringatan di sisi hulu sebelum arus deras, lalu garis aliran
 * selama arus. Murni VFX; dorongan diterapkan oleh scene.
 */
export function createCurrentFx(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(DEPTH);
  const rng = mulberry32(11);
  const width = scene.scale.width;
  const streaks = Array.from({ length: STREAKS }, () => ({
    x: rng() * width,
    y: randRange(rng, 24, scene.scale.height - 24),
    len: randRange(rng, 10, 26),
    speed: randRange(rng, 2.5, 4),
  }));

  return {
    update(
      state: CurrentState,
      direction: 1 | -1,
      now: number,
      dtMs: number,
      calmFlashes: boolean,
    ) {
      g.clear();
      if (state.phase === 'warning') {
        const on = calmFlashes || Math.floor(now / 200) % 2 === 0;
        g.lineStyle(2, 0xf9c22b, on ? 0.9 : 0.3);
        const x = direction === 1 ? 30 : width - 30;
        for (let y = 60; y <= 300; y += 60) {
          for (let k = 0; k < 2; k++) {
            const cx = x + direction * k * 8;
            g.lineBetween(cx, y - 6, cx + direction * 6, y);
            g.lineBetween(cx + direction * 6, y, cx, y + 6);
          }
        }
        return;
      }
      if (state.phase !== 'surge') return;
      g.lineStyle(1, 0xcf657f, 0.55 * state.intensity);
      for (const s of streaks) {
        s.x += (state.vx * s.speed * dtMs) / 1000;
        if (s.x > width + 30) s.x = -30;
        if (s.x < -30) s.x = width + 30;
        g.lineBetween(s.x, s.y, s.x - direction * s.len, s.y);
      }
    },
  };
}
