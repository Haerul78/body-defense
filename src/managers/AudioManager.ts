import type * as Phaser from 'phaser';

export interface SfxOptions {
  /** Batas instance bersamaan untuk key yang sama (mencegah "tembok suara"). */
  maxInstances?: number;
  /** Variasi pitch acak dalam cent (±). */
  detuneRange?: number;
  /** Stereo pan -1..1 (tidak berpengaruh di iOS Safari). */
  pan?: number;
}

/**
 * Pembungkus Phaser Sound Manager: bus musik/SFX, batas instance, crossfade musik.
 * Aman dipanggil walau asset audio belum ada (key tidak dikenal diabaikan dengan warning sekali).
 */
export class AudioManager {
  private musicVolume = 0.7;
  private sfxVolume = 0.8;
  private music: Phaser.Sound.BaseSound | null = null;
  private warned = new Set<string>();

  constructor(private readonly game: Phaser.Game) {}

  setVolumes(music: number, sfx: number): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (this.music && 'setVolume' in this.music) {
      (this.music as Phaser.Sound.WebAudioSound).setVolume(music);
    }
  }

  private exists(key: string): boolean {
    if (this.game.cache.audio.exists(key)) return true;
    if (!this.warned.has(key)) {
      this.warned.add(key);
      console.warn(`[audio] key belum dimuat: ${key}`);
    }
    return false;
  }

  playSfx(key: string, opts: SfxOptions = {}): void {
    if (this.sfxVolume <= 0 || !this.exists(key)) return;
    const playing = this.game.sound.getAll(key).filter((s) => s.isPlaying).length;
    if (playing >= (opts.maxInstances ?? 4)) return;
    const range = opts.detuneRange ?? 50;
    this.game.sound.play(key, {
      volume: this.sfxVolume,
      detune: (Math.random() * 2 - 1) * range,
      pan: opts.pan ?? 0,
    });
  }

  playMusic(scene: Phaser.Scene, key: string, fadeMs = 600): void {
    if (!this.exists(key)) return;
    if (this.music?.key === key && this.music.isPlaying) return;
    const old = this.music;
    if (old) {
      scene.tweens.add({
        targets: old,
        volume: 0,
        duration: fadeMs,
        onComplete: () => old.destroy(),
      });
    }
    const next = this.game.sound.add(key, { loop: true, volume: 0 });
    next.play();
    scene.tweens.add({ targets: next, volume: this.musicVolume, duration: fadeMs });
    this.music = next;
  }

  stopMusic(): void {
    this.music?.stop();
    this.music?.destroy();
    this.music = null;
  }
}
