import * as Phaser from 'phaser';
import { RegistryKeys, SceneKeys } from '../config/constants';
import { TypedEventBus, type GameEvents } from '../core/EventBus';
import { AudioManager } from '../managers/AudioManager';
import { SaveManager } from '../managers/SaveManager';
import { markReady } from '../debug';
import { applyDocumentLang } from '../ui/i18n';

/** Menyiapkan layanan global (save, event bus, audio) lalu pindah ke Preload. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Boot);
  }

  create(): void {
    void this.init_services();
  }

  private async init_services(): Promise<void> {
    const save = await SaveManager.create();
    const audio = new AudioManager(this.game);
    const { musicVolume, sfxVolume } = save.current.settings;
    audio.setVolumes(musicVolume, sfxVolume);

    this.registry.set(RegistryKeys.SaveManager, save);
    this.registry.set(RegistryKeys.Events, new TypedEventBus<GameEvents>());
    this.registry.set(RegistryKeys.Audio, audio);
    if (save.lastStatus !== 'ok') console.warn(`[save] data save di-${save.lastStatus}`);

    applyDocumentLang(save.current.settings.language);
    markReady(this.game, save.backend.name);
    this.scene.start(SceneKeys.Preload);
  }
}
