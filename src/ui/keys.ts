import * as Phaser from 'phaser';

/**
 * Pendengar `keydown` untuk aksi yang tidak idempoten (menggeser pilihan, menambah angka).
 *
 * Phaser 4.2.1 kadang memancarkan event DOM yang SAMA berulang kali ketika dua tekanan masuk
 * di frame yang sama (terukur: browser mengirim 3 event, plugin memancarkan 4–6). Event yang
 * sudah diproses dibuang, begitu juga pengulangan otomatis saat tombol ditahan dan tekanan yang
 * terjadi sebelum scene ini dibuat. Pendengar
 * dilepas otomatis saat scene ditutup.
 */
export function onKeyDown(scene: Phaser.Scene, handler: (e: KeyboardEvent) => void): void {
  const kb = scene.input.keyboard;
  if (!kb) return;
  const seen = new WeakSet<KeyboardEvent>();
  // Tekanan yang terjadi sebelum scene ini ada milik layar sebelumnya (mis. Esc yang membuka jeda).
  const bornAt = performance.now();
  const listener = (e: KeyboardEvent): void => {
    if (e.repeat || seen.has(e) || e.timeStamp < bornAt) return;
    seen.add(e);
    handler(e);
  };
  kb.on('keydown', listener);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', listener));
}
