import * as Phaser from 'phaser';

/**
 * Pengganti kedip putih saat "Kurangi kilatan" aktif: sprite menggelap sebentar.
 * Menggelapkan (bukan memberi warna) agar tetap terlihat pada warna musuh apa pun.
 */
const CALM_TINT = 0x9a9a9a;

/** Umpan balik kena tembak; hilangkan dengan `clearTint()`. */
export function applyHitTint(sprite: Phaser.GameObjects.Sprite, calm: boolean): void {
  if (calm) sprite.setTint(CALM_TINT).setTintMode(Phaser.TintModes.MULTIPLY);
  else sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
}
