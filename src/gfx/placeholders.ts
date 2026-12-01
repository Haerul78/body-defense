import type * as Phaser from 'phaser';
import { SPRITES } from '../assets/manifest';
import type { PickupKind } from '../core/data/schema';

/**
 * Tekstur placeholder Phase B (digambar saat runtime) untuk asset yang belum diproduksi.
 * Asset final menggantikan key di sini tanpa mengubah kode entity (musuh: sudah final).
 * Warna mengikuti kode faksi art direction §4.3.
 */
export const TEX = {
  player: 'ph_player',
  eye: 'ph_eye',
  bullet: 'ph_bullet',
  enemyBullet: 'ph_enemy_bullet',
  telegraph: 'ph_telegraph',
  /** Musuh sudah memakai sprite final (Phase C pilot). */
  enemy: SPRITES,
  pickup: { sayur: 'ph_sayur', barbel: 'ph_barbel' } satisfies Record<PickupKind, string>,
} as const;

const OUTLINE = 0x2e222f;

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX.player)) return;
  const g = scene.add.graphics();

  const bake = (key: string, w: number, h: number, draw: () => void): void => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };

  // Player: sel imun putih-cyan.
  bake(TEX.player, 22, 22, () => {
    g.fillStyle(OUTLINE).fillCircle(11, 11, 11);
    g.fillStyle(0xd4f6ff).fillCircle(11, 11, 10);
    g.fillStyle(0x8ff8e2).fillCircle(11, 11, 6);
  });
  bake(TEX.eye, 6, 6, () => {
    g.fillStyle(OUTLINE).fillCircle(3, 3, 3);
    g.fillStyle(0x1b3a4b).fillCircle(3, 3, 2);
  });
  bake(TEX.bullet, 8, 8, () => {
    g.fillStyle(0xfff7a8).fillCircle(4, 4, 4);
    g.fillStyle(0xffffff).fillCircle(4, 4, 2);
  });
  bake(TEX.enemyBullet, 8, 8, () => {
    g.fillStyle(0xe83b3b).fillCircle(4, 4, 4);
    g.fillStyle(0xffb570).fillCircle(4, 4, 2);
  });
  bake(TEX.telegraph, 24, 24, () => {
    g.lineStyle(2, 0xff6b6b).strokeCircle(12, 12, 10);
  });
  bake(TEX.pickup.sayur, 12, 12, () => {
    g.fillStyle(OUTLINE).fillRoundedRect(0, 0, 12, 12, 3);
    g.fillStyle(0x1ebc73).fillRoundedRect(1, 1, 10, 10, 3);
    g.fillStyle(0xfbff86).fillRect(5, 3, 2, 6);
    g.fillStyle(0xfbff86).fillRect(3, 5, 6, 2);
  });
  bake(TEX.pickup.barbel, 12, 12, () => {
    g.fillStyle(OUTLINE).fillRoundedRect(0, 0, 12, 12, 3);
    g.fillStyle(0x4d9be6).fillRoundedRect(1, 1, 10, 10, 3);
    g.fillStyle(0xd4f6ff).fillRect(2, 5, 8, 2);
    g.fillStyle(0xd4f6ff).fillRect(2, 3, 2, 6);
    g.fillStyle(0xd4f6ff).fillRect(8, 3, 2, 6);
  });
  g.destroy();
}
