import type * as Phaser from 'phaser';
import type { EnemyKind, PickupKind } from '../core/data/schema';

/**
 * Tekstur placeholder Phase B (digambar saat runtime). Diganti atlas pixel art final di Phase C
 * tanpa mengubah kode entity — cukup ganti key di sini.
 * Warna mengikuti kode faksi art direction §4.3.
 */
export const TEX = {
  player: 'ph_player',
  eye: 'ph_eye',
  bullet: 'ph_bullet',
  enemyBullet: 'ph_enemy_bullet',
  telegraph: 'ph_telegraph',
  enemy: { bacil: 'ph_bacil', coccus: 'ph_coccus', influenza: 'ph_influenza' } satisfies Record<
    EnemyKind,
    string
  >,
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
  // Bakteri: hijau limau. Basil = kapsul.
  bake(TEX.enemy.bacil, 20, 20, () => {
    g.fillStyle(OUTLINE).fillRoundedRect(1, 4, 18, 12, 6);
    g.fillStyle(0x91db69).fillRoundedRect(2, 5, 16, 10, 5);
    g.fillStyle(0x1e6f50).fillCircle(13, 10, 2);
  });
  bake(TEX.enemy.coccus, 12, 12, () => {
    g.fillStyle(OUTLINE).fillCircle(6, 6, 6);
    g.fillStyle(0xcddf6c).fillCircle(6, 6, 5);
  });
  // Virus: magenta dengan duri.
  bake(TEX.enemy.influenza, 22, 22, () => {
    g.fillStyle(0xc32454);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillCircle(11 + Math.cos(a) * 9, 11 + Math.sin(a) * 9, 2);
    }
    g.fillStyle(OUTLINE).fillCircle(11, 11, 8);
    g.fillStyle(0xf04f78).fillCircle(11, 11, 7);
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
