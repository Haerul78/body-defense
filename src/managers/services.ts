import type * as Phaser from 'phaser';
import { RegistryKeys } from '../config/constants';
import type { GameEventBus } from '../core/EventBus';
import type { AudioManager } from './AudioManager';
import type { SaveManager } from './SaveManager';

export interface Services {
  save: SaveManager;
  events: GameEventBus;
  audio: AudioManager;
}

/** Akses layanan global yang dipasang oleh scene Boot di registry game. */
export function services(scene: Phaser.Scene): Services {
  const r = scene.registry;
  const save = r.get(RegistryKeys.SaveManager) as SaveManager | undefined;
  const events = r.get(RegistryKeys.Events) as GameEventBus | undefined;
  const audio = r.get(RegistryKeys.Audio) as AudioManager | undefined;
  if (!save || !events || !audio)
    throw new Error('Services belum diinisialisasi (Boot belum jalan)');
  return { save, events, audio };
}
