import * as Phaser from 'phaser';
import { VESSEL_ARENA } from '../assets/manifest';
import { mixColor } from '../core/color';
import { mulberry32, randRange } from '../core/rng';

/** Warna latar menu: merah marun gelap di atas, makin gelap ke bawah (selaras latar arena). */
const TOP = 0x2a0d14;
const BOTTOM = 0x12090d;
const BANDS = 8;
const FADE_MS = 200;
const FADE_RGB = [18, 9, 13] as const;
/** Kedalaman di bawah semua isi menu (panel Ensiklopedia memakai -1). */
const DEPTH = -10;

/** Tiga lapis sel darah: yang jauh kecil, redup, lambat; yang dekat besar dan lebih cepat. */
const LAYERS = [
  { count: 5, scale: 1, alpha: 0.16, speed: [5, 8] },
  { count: 4, scale: 1.5, alpha: 0.22, speed: [9, 13] },
  { count: 3, scale: 2, alpha: 0.28, speed: [14, 19] },
] as const;

/**
 * Latar bersama semua menu: pita warna bertingkat, sel darah merah yang hanyut pelan, dan
 * kamera yang memudar masuk. Tanpa asset baru (memakai sel darah dari arena) dan tanpa kedip:
 * gerakannya lambat dan terus-menerus, memudar masuk hanya dari warna latar.
 */
export function enterMenu(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  scene.cameras.main.setBackgroundColor(BOTTOM);
  const bandH = Math.ceil(height / BANDS);
  for (let i = 0; i < BANDS; i++) {
    const color = mixColor(TOP, BOTTOM, i / (BANDS - 1));
    scene.add.rectangle(width / 2, i * bandH + bandH / 2, width, bandH, color).setDepth(DEPTH - 1);
  }

  const rng = mulberry32(11);
  const cells = LAYERS.flatMap((layer) =>
    Array.from({ length: layer.count }, (_, i) => {
      const sprite = scene.add
        .sprite(
          ((i + rng()) / layer.count) * width,
          randRange(rng, 20, height - 20),
          VESSEL_ARENA.rbc,
          '0',
        )
        .setDepth(DEPTH)
        .setScale(layer.scale)
        .setAlpha(layer.alpha);
      sprite.play({ key: `${VESSEL_ARENA.rbc}_idle`, startFrame: Math.floor(rng() * 4) });
      return { sprite, speed: randRange(rng, layer.speed[0], layer.speed[1]) };
    }),
  );
  const drift = (_time: number, delta: number): void => {
    for (const c of cells) {
      c.sprite.x += (c.speed * delta) / 1000;
      if (c.sprite.x > width + 16) c.sprite.x = -16;
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, drift);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, drift),
  );

  scene.cameras.main.fadeIn(FADE_MS, ...FADE_RGB);
}
