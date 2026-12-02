/** Resolusi logis (TDR-06). Semua posisi gameplay & UI memakai koordinat ini. */
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;

export const SceneKeys = {
  Boot: 'Boot',
  Preload: 'Preload',
  Title: 'Title',
  CharacterSelect: 'CharacterSelect',
  WorldMap: 'WorldMap',
  Game: 'Game',
  HUD: 'HUD',
  Pause: 'Pause',
  UpgradePick: 'UpgradePick',
  Result: 'Result',
  Settings: 'Settings',
  Codex: 'Codex',
  ImmuneMemory: 'ImmuneMemory',
  AssetPreview: 'AssetPreview',
} as const;

export type SceneKey = (typeof SceneKeys)[keyof typeof SceneKeys];

/** Kunci registry Phaser yang dipakai lintas scene. */
export const RegistryKeys = {
  SaveManager: 'saveManager',
  Audio: 'audio',
  Events: 'events',
} as const;

export const Palette = {
  background: 0x12090d,
  panel: 0x2a1520,
  panelHover: 0x4a2335,
  text: '#f4e6e9',
  textDim: '#b79aa3',
  accent: '#5fd3c4',
  danger: '#ff6b6b',
} as const;
