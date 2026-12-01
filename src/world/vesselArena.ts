import * as Phaser from 'phaser';
import { mulberry32, randRange } from '../core/rng';

export interface VesselArenaKeys {
  /** Key peta Tiled (load.tilemapTiledJSON). */
  map: string;
  /** Key gambar tileset (load.image). */
  tiles: string;
  /** Key sheet sel darah merah (load.aseprite) yang animasinya sudah terdaftar. */
  rbc: string;
}

/** Nama tileset di dalam peta Tiled. */
const TILESET_NAME = 'vessel';
const LAYERS = [
  { name: 'floor', depth: 0 },
  { name: 'walls', depth: 0.8 },
  { name: 'wall_bottom', depth: 0.81 },
] as const;
const RBC_COUNT = 14;
const RBC_DEPTH = 0.4;

export interface VesselArena {
  /** Kecepatan arus saat ini (px/detik); sel darah ikut terbawa. */
  setFlow(vx: number): void;
}

/**
 * Latar arena pembuluh darah: lantai & dinding dari peta Tiled, plus sel darah merah yang hanyut
 * pelan. Murni visual — batas gameplay tetap diatur physics world bounds. Aktor memakai depth >= 1.
 */
export function createVesselArena(scene: Phaser.Scene, keys: VesselArenaKeys): VesselArena {
  let flow = 0;
  const map = scene.make.tilemap({ key: keys.map });
  const tileset = map.addTilesetImage(TILESET_NAME, keys.tiles);
  if (!tileset) throw new Error(`Tileset "${TILESET_NAME}" tidak ditemukan di peta ${keys.map}`);
  for (const l of LAYERS) {
    // Tanpa x/y: posisi (termasuk offsety dinding bawah) diambil dari data peta.
    const layer = map.createLayer(l.name, tileset);
    if (!layer) throw new Error(`Layer "${l.name}" tidak ada di peta ${keys.map}`);
    layer.setDepth(l.depth);
  }

  const width = scene.scale.width;
  const height = scene.scale.height;
  const rng = mulberry32(7);
  const cells = Array.from({ length: RBC_COUNT }, (_, i) => {
    const sprite = scene.add
      .sprite(((i + rng()) / RBC_COUNT) * width, randRange(rng, 30, height - 30), keys.rbc, '0')
      .setDepth(RBC_DEPTH)
      .setAlpha(0.85);
    sprite.play({ key: `${keys.rbc}_idle`, startFrame: Math.floor(rng() * 4) });
    return { sprite, speed: randRange(rng, 8, 22) };
  });

  const drift = (_time: number, delta: number): void => {
    for (const c of cells) {
      c.sprite.x += ((c.speed + flow * 1.6) * delta) / 1000;
      if (c.sprite.x > width + 8) c.sprite.x = -8;
      if (c.sprite.x < -8) c.sprite.x = width + 8;
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, drift);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, drift),
  );
  return {
    setFlow(vx: number): void {
      flow = vx;
    },
  };
}
