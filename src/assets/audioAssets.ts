import type * as Phaser from 'phaser';
import { MUSIC_KEYS, SFX } from '../core/audioMix';

/**
 * `?audio=preview` di server dev: memuat audio dari art-source (hasil render terbaru, sebelum
 * disetujui) menggantikan audio final di public/assets/audio.
 */
export const audioPreview = (): boolean =>
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('audio') === 'preview';

const folder = (pack: 'audio_sfx' | 'audio_music'): string =>
  audioPreview() ? `art-source/audio/${pack}/export/` : 'assets/audio/';

export function loadAudio(load: Phaser.Loader.LoaderPlugin): void {
  // Tanpa Web Audio, Phaser beralih ke HTML5 Audio yang bisa tidak pernah selesai memuat (terjadi
  // di WebKit uji): layar muat macet. Lebih baik game berjalan tanpa suara.
  if (!load.scene.sys.game.device.audio.webAudio) return;
  for (const [pack, keys] of [
    ['audio_sfx', Object.keys(SFX)],
    ['audio_music', MUSIC_KEYS],
  ] as const) {
    const dir = folder(pack);
    // OGG dulu (loop akurat per sampel); M4A untuk browser tanpa dukungan OGG.
    for (const key of keys) load.audio(key, [`${dir}${key}.ogg`, `${dir}${key}.m4a`]);
  }
}
