import type * as Phaser from 'phaser';

const SIZE = 96;

/**
 * Tekstur SEMENTARA boss (digambar saat runtime) sampai sprite final disetujui pengguna.
 * Tidak dipakai bila sheet dengan key yang sama sudah dimuat.
 */
export function ensureBossPlaceholder(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  const c = SIZE / 2;
  g.fillStyle(0x2e222f).fillCircle(c, c, 38);
  g.fillStyle(0x676633);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillCircle(c + Math.cos(a) * 28, c + Math.sin(a) * 28, 11);
  }
  g.fillStyle(0xa2a947).fillCircle(c, c, 26);
  g.fillStyle(0x2e222f)
    .fillCircle(c - 9, c - 5, 5)
    .fillCircle(c + 9, c - 5, 5);
  g.generateTexture(key, SIZE, SIZE);
  g.destroy();
}
