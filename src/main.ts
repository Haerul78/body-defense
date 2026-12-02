import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, Palette } from './config/constants';
import { installDebugApi } from './debug';
import { AssetPreviewScene } from './scenes/AssetPreview';
import { BootScene } from './scenes/Boot';
import { GameScene } from './scenes/Game';
import {
  CharacterSelectScene,
  CodexScene,
  SettingsScene,
  TitleScene,
  WorldMapScene,
} from './scenes/menus';
import { ImmuneMemoryScene } from './scenes/memory';
import { HUDScene, PauseScene, ResultScene } from './scenes/overlays';
import { PreloadScene } from './scenes/Preload';
import { UpgradePickScene } from './scenes/upgradePick';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: Palette.background,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  input: { gamepad: true },
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    CharacterSelectScene,
    WorldMapScene,
    GameScene,
    HUDScene,
    PauseScene,
    UpgradePickScene,
    ResultScene,
    SettingsScene,
    CodexScene,
    ImmuneMemoryScene,
    AssetPreviewScene,
  ],
};

const game = new Phaser.Game(config);
installDebugApi(game);
