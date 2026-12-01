import * as Phaser from 'phaser';
import { Palette, SceneKeys } from '../config/constants';
import type { RunResult } from '../core/EventBus';
import { services } from '../managers/services';
import { addNote, addTitle, Button } from '../ui/Button';

/** HUD berjalan paralel dengan Game dan hanya mendengar EventBus (§6.3). */
export class HUDScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.HUD);
  }

  create(): void {
    const style = { fontFamily: 'monospace', fontSize: '10px', color: Palette.text };
    const hearts = this.add.graphics().setDepth(1);
    const score = this.add.text(620, 20, '', style).setOrigin(1, 0);
    const comboText = this.add
      .text(620, 33, '', { ...style, color: Palette.accent })
      .setOrigin(1, 0);
    const wave = this.add.text(320, 20, '', style).setOrigin(0.5, 0);
    const dashBar = this.add.graphics();
    const banner = this.add
      .text(320, 150, '', { fontFamily: 'monospace', fontSize: '18px', color: Palette.text })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(5);

    let hp = 0;
    let maxHp = 0;
    let shield = false;
    const drawHearts = (): void => {
      hearts.clear();
      for (let i = 0; i < maxHp; i++) {
        const x = 22 + i * 14;
        hearts.fillStyle(0x2e222f).fillRect(x - 1, 19, 12, 11);
        hearts.fillStyle(i < hp ? 0xe83b3b : 0x5a3a44).fillRect(x, 20, 10, 9);
      }
      if (shield) hearts.lineStyle(2, 0x4d9be6).strokeRect(18, 16, maxHp * 14 + 4, 17);
    };

    const { events } = services(this);
    const offs = [
      events.on('hud:hp', (cur, max) => {
        hp = cur;
        maxHp = max;
        drawHearts();
      }),
      events.on('hud:shield', (active) => {
        shield = active;
        drawHearts();
      }),
      events.on('hud:score', (s, combo, mult) => {
        score.setText(`SKOR ${s}`);
        comboText.setText(combo > 0 ? `COMBO ${combo}  x${mult}` : '');
      }),
      events.on('hud:wave', (w, total) =>
        wave.setText(w > 0 ? `WAVE ${w}/${total}` : 'BERSIAP...'),
      ),
      events.on('hud:dash', (ready) => {
        dashBar.clear();
        dashBar.fillStyle(0x2e222f).fillRect(20, 36, 44, 5);
        dashBar.fillStyle(ready >= 1 ? 0x8ff8e2 : 0x4d6a73).fillRect(21, 37, 42 * ready, 3);
      }),
      events.on('hud:banner', (text) => {
        this.tweens.killTweensOf(banner);
        banner.setText(text).setAlpha(1).setScale(1.2);
        this.tweens.add({ targets: banner, scale: 1, duration: 200 });
        this.tweens.add({ targets: banner, alpha: 0, delay: 1100, duration: 400 });
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offs.forEach((off) => off()));
  }
}

interface StageData {
  stageId: string;
  characterId: string;
}

export class PauseScene extends Phaser.Scene {
  private data_!: StageData;

  constructor() {
    super(SceneKeys.Pause);
  }

  init(data: StageData): void {
    this.data_ = data;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);
    addTitle(this, 'Jeda', 110);
    const resume = (): void => {
      services(this).events.emit('game:resume');
      this.scene.resume(SceneKeys.Game);
      this.scene.stop();
    };
    new Button(this, 320, 160, 'Lanjutkan', resume);
    new Button(this, 320, 190, 'Ulangi', () => {
      this.scene.stop(SceneKeys.Game);
      this.scene.start(SceneKeys.Game, this.data_);
    });
    new Button(this, 320, 220, 'Ke Peta', () => {
      this.scene.stop(SceneKeys.Game);
      this.scene.start(SceneKeys.WorldMap, { characterId: this.data_.characterId });
    });
    this.input.keyboard?.once('keydown-ESC', resume);
  }
}

export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private characterId = 'neutrophil';

  constructor() {
    super(SceneKeys.Result);
  }

  init(data: { result: RunResult; characterId?: string }): void {
    this.result = data.result;
    this.characterId = data.characterId ?? 'neutrophil';
  }

  create(): void {
    const r = this.result;
    addTitle(this, r.win ? 'Organ Pulih!' : 'Infeksi Menyebar...', 80);
    addNote(this, `Stage ${r.stageId}  -  Skor ${r.score}`, 110);
    if (r.rank) {
      this.add
        .text(320, 140, `RANK ${r.rank}`, {
          fontFamily: 'monospace',
          fontSize: '22px',
          color: r.rank === 'S' ? '#fbff86' : Palette.accent,
        })
        .setOrigin(0.5);
    }
    addNote(this, `Combo terbaik ${r.bestCombo}${r.newBest ? '   - REKOR BARU!' : ''}`, 166);
    addNote(this, 'Fakta kesehatan tampil di sini (Phase F).', 184);
    new Button(this, 320, 225, 'Ulangi', () =>
      this.scene.start(SceneKeys.Game, { stageId: r.stageId, characterId: this.characterId }),
    );
    new Button(this, 320, 255, 'Ke Peta', () =>
      this.scene.start(SceneKeys.WorldMap, { characterId: this.characterId }),
    );
  }
}
