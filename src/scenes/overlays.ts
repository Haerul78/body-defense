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
    const hp = this.add.text(20, 20, '', style);
    const score = this.add.text(620, 20, '', style).setOrigin(1, 0);
    const wave = this.add.text(320, 20, '', style).setOrigin(0.5, 0);
    const { events } = services(this);
    const offs = [
      events.on('hud:hp', (cur, max) =>
        hp.setText(`HP ${'#'.repeat(cur)}${'.'.repeat(max - cur)}`),
      ),
      events.on('hud:score', (s, combo) => score.setText(`SKOR ${s}  x${combo}`)),
      events.on('hud:wave', (w, total) => wave.setText(`WAVE ${w}/${total}`)),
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
    addTitle(this, r.win ? 'Organ Pulih!' : 'Infeksi Menyebar...', 90);
    addNote(this, `Stage ${r.stageId}  -  Skor ${r.score}`, 120);
    addNote(this, 'Fakta kesehatan tampil di sini (Phase F).', 140);
    new Button(this, 320, 200, 'Ulangi', () =>
      this.scene.start(SceneKeys.Game, { stageId: r.stageId, characterId: this.characterId }),
    );
    new Button(this, 320, 230, 'Ke Peta', () =>
      this.scene.start(SceneKeys.WorldMap, { characterId: this.characterId }),
    );
  }
}
