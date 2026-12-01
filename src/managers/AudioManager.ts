import * as Phaser from 'phaser';
import {
  MUSIC_VOLUME,
  SFX,
  SfxThrottle,
  type MusicKey,
  type SfxKey,
  type SfxMix,
} from '../core/audioMix';

const LOG_LIMIT = 200;
const FADE_MS = 600;

type Sound = Phaser.Sound.WebAudioSound;

interface Fade {
  sound: Sound;
  from: number;
  to: number;
  elapsed: number;
  duration: number;
}

/**
 * Pembungkus Phaser Sound Manager: bus musik/SFX, batas instance, crossfade musik.
 * Aman dipanggil walau asset audio tidak dimuat (belum disetujui / belum diintegrasikan).
 * Crossfade memakai event `step` game, bukan tween scene, agar tidak terputus saat scene
 * berganti atau dijeda.
 */
export class AudioManager {
  private musicVolume = 0.7;
  private sfxVolume = 0.8;
  private music: Sound | null = null;
  /** Musik yang diminta; diputar setelah audio dibuka oleh input pertama (aturan browser). */
  private wanted: MusicKey | null = null;
  private fades: Fade[] = [];
  private readonly throttle = new SfxThrottle();
  /** Bunyi yang benar-benar diputar (debug & test). */
  readonly log: string[] = [];

  constructor(private readonly game: Phaser.Game) {
    game.events.on(Phaser.Core.Events.STEP, (_time: number, delta: number) => this.step(delta));
    game.sound.once(Phaser.Sound.Events.UNLOCKED, () => this.startMusic(FADE_MS));
  }

  /** Musik yang sedang diminta, atau null. */
  get currentMusic(): MusicKey | null {
    return this.wanted;
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    const target = this.musicTarget();
    const fade = this.fades.find((f) => f.sound === this.music);
    if (fade) fade.to = target;
    else this.music?.setVolume(target);
  }

  playSfx(key: SfxKey, pan = 0): void {
    if (this.sfxVolume <= 0 || this.game.sound.locked || !this.game.cache.audio.exists(key)) return;
    const mix: SfxMix = SFX[key];
    if (!this.throttle.tryPlay(key, performance.now(), mix.minGapMs)) return;
    const playing = this.game.sound.getAll(key).filter((s) => s.isPlaying).length;
    if (playing >= (mix.maxInstances ?? 4)) return;
    const detune = mix.detune ?? 0;
    this.game.sound.play(key, {
      volume: this.sfxVolume * mix.volume,
      detune: (Math.random() * 2 - 1) * detune,
      pan,
    });
    this.record(key);
  }

  playMusic(key: MusicKey, fadeMs = FADE_MS): void {
    if (this.wanted === key) return;
    this.fadeOutCurrent(fadeMs);
    this.wanted = key;
    this.startMusic(fadeMs);
  }

  stopMusic(fadeMs = FADE_MS): void {
    this.wanted = null;
    this.fadeOutCurrent(fadeMs);
  }

  private musicTarget(): number {
    return this.musicVolume * MUSIC_VOLUME;
  }

  private startMusic(fadeMs: number): void {
    const key = this.wanted;
    if (!key || this.music || this.game.sound.locked || !this.game.cache.audio.exists(key)) return;
    const next = this.game.sound.add(key, { loop: true, volume: 0 }) as Sound;
    next.play();
    this.music = next;
    this.fades.push({ sound: next, from: 0, to: this.musicTarget(), elapsed: 0, duration: fadeMs });
    this.record(key);
  }

  private fadeOutCurrent(fadeMs: number): void {
    const old = this.music;
    if (!old) return;
    this.music = null;
    this.fades = this.fades.filter((f) => f.sound !== old);
    this.fades.push({ sound: old, from: old.volume, to: 0, elapsed: 0, duration: fadeMs });
  }

  private step(delta: number): void {
    if (this.fades.length === 0) return;
    this.fades = this.fades.filter((f) => {
      f.elapsed += delta;
      const k = f.duration <= 0 ? 1 : Math.min(1, f.elapsed / f.duration);
      f.sound.setVolume(f.from + (f.to - f.from) * k);
      if (k < 1) return true;
      if (f.sound !== this.music) f.sound.destroy();
      return false;
    });
  }

  private record(key: string): void {
    this.log.push(key);
    if (this.log.length > LOG_LIMIT) this.log.shift();
  }
}
