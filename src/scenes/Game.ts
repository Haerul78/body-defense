import * as Phaser from 'phaser';
import { Palette, SceneKeys } from '../config/constants';
import type { RunResult } from '../core/EventBus';
import { InputManager } from '../managers/InputManager';
import { services } from '../managers/services';

export interface GameSceneData {
  stageId?: string;
  characterId?: string;
}

const ARENA_MARGIN = 16;
const PLAYER_SPEED = 150; // px/detik pada resolusi logis (GDD §3.4)
const PLAYER_RADIUS = 10;

/**
 * Phase A: arena kosong + player placeholder untuk memverifikasi input, physics berbasis delta,
 * scaling, dan alur scene (HUD paralel, Pause overlay, Result). Gameplay penuh = Phase B.
 */
export class GameScene extends Phaser.Scene {
  private input2!: InputManager;
  private player!: Phaser.GameObjects.Arc;
  private aimLine!: Phaser.GameObjects.Line;
  private stageId = '1-1';
  private characterId = 'neutrophil';
  private score = 0;
  private ended = false;

  constructor() {
    super(SceneKeys.Game);
  }

  init(data: GameSceneData): void {
    this.stageId = data.stageId ?? '1-1';
    this.characterId = data.characterId ?? 'neutrophil';
    this.score = 0;
    this.ended = false;
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(0x2a0d14);
    this.add
      .rectangle(width / 2, height / 2, width - ARENA_MARGIN * 2, height - ARENA_MARGIN * 2)
      .setStrokeStyle(2, 0x7a2a3a);
    this.physics.world.setBounds(
      ARENA_MARGIN,
      ARENA_MARGIN,
      width - ARENA_MARGIN * 2,
      height - ARENA_MARGIN * 2,
    );

    this.player = this.add
      .circle(width / 2, height / 2, PLAYER_RADIUS, 0xe8fbff)
      .setStrokeStyle(1, 0x1b3a4b);
    this.physics.add.existing(this.player);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setCircle(PLAYER_RADIUS).setCollideWorldBounds(true);
    this.aimLine = this.add.line(0, 0, 0, 0, 0, 0, 0x5fd3c4).setOrigin(0, 0).setLineWidth(1);

    this.input2 = new InputManager(this);

    this.add
      .text(
        width / 2,
        height - 8,
        `Stage ${this.stageId} - ${this.characterId} | WASD gerak, mouse bidik, Esc pause`,
        {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: Palette.textDim,
        },
      )
      .setOrigin(0.5, 1);

    this.scene.launch(SceneKeys.HUD);
    const { events } = services(this);
    // HUD baru membuat listener di create(); kirim state awal setelah frame pertama.
    this.time.delayedCall(0, () => {
      events.emit('hud:hp', 3, 3);
      events.emit('hud:score', this.score, 1);
      events.emit('hud:wave', 0, 3);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(SceneKeys.HUD));
  }

  override update(): void {
    if (this.ended) return;
    const inp = this.input2;
    inp.update();

    if (inp.justPressed('pause')) {
      this.openPause();
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const mv = inp.move;
    body.setVelocity(mv.x * PLAYER_SPEED, mv.y * PLAYER_SPEED);

    const aim = inp.aimFrom(this.player.x, this.player.y);
    if (aim) {
      this.aimLine.setTo(
        this.player.x,
        this.player.y,
        this.player.x + aim.x * 24,
        this.player.y + aim.y * 24,
      );
    }
  }

  openPause(): void {
    services(this).events.emit('game:pause');
    this.scene.launch(SceneKeys.Pause, { stageId: this.stageId, characterId: this.characterId });
    this.scene.pause();
  }

  /** Dipakai debug API & test e2e sampai gameplay Phase B ada. */
  endRun(win: boolean): void {
    if (this.ended) return;
    this.ended = true;
    const result: RunResult = { stageId: this.stageId, win, score: win ? 1000 : 0 };
    const svc = services(this);
    svc.events.emit('game:over', result);
    void svc.save
      .update((d) => {
        const prev = d.progress[result.stageId] ?? { cleared: false, bestScore: 0, bestRank: null };
        d.progress[result.stageId] = {
          cleared: prev.cleared || win,
          bestScore: Math.max(prev.bestScore, result.score),
          bestRank: prev.bestRank,
        };
      })
      .then(() => this.scene.start(SceneKeys.Result, { result, characterId: this.characterId }));
  }
}
