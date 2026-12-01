import type * as Phaser from 'phaser';
import { MUSIC_KEYS, SFX } from '../core/audioMix';

/**
 * True setelah audio disetujui pengguna dan disalin ke public/assets/audio
 * (`node tools/assets/integrate.ts integrate`). Sebelum itu audio hanya bisa didengar lewat
 * mode pratinjau di server pengembangan.
 */
const AUDIO_INTEGRATED = false;

/** `?audio=preview` di server dev: memuat audio yang belum disetujui langsung dari art-source. */
export const audioPreview = (): boolean =>
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('audio') === 'preview';

const folder = (pack: 'audio_sfx' | 'audio_music'): string | null => {
  if (audioPreview()) return `art-source/audio/${pack}/export/`;
  return AUDIO_INTEGRATED ? 'assets/audio/' : null;
};

export function loadAudio(load: Phaser.Loader.LoaderPlugin): void {
  for (const [pack, keys] of [
    ['audio_sfx', Object.keys(SFX)],
    ['audio_music', MUSIC_KEYS],
  ] as const) {
    const dir = folder(pack);
    if (!dir) continue;
    // OGG dulu (loop akurat per sampel); M4A untuk browser tanpa dukungan OGG.
    for (const key of keys) load.audio(key, [`${dir}${key}.ogg`, `${dir}${key}.m4a`]);
  }
}
