import * as Phaser from 'phaser';
import { SceneKeys } from '../config/constants';
import { STAGE_ORDER } from '../config/data';
import { POWERUP_KINDS, type PowerUpKind } from '../core/data/schema';
import { findEntry } from '../core/codex';
import type { RunResult } from '../core/EventBus';
import { nextStage, worldOf } from '../core/progress';
import { services } from '../managers/services';
import { addNote, addPanel, addTitle, Button } from '../ui/Button';
import { codexOf, tr } from '../ui/i18n';
import { MenuNav } from '../ui/MenuNav';
import { TextColor, textStyle } from '../ui/theme';

/** Warna bilah tiap power-up di HUD (sama dengan warna aura/siluet sementara). */
const POWERUP_COLOR: Record<PowerUpKind, number> = {
  vitaminC: 0xfb6b1d,
  antibody: 0xa884f3,
  fever: 0xe83b3b,
};

const WRAP = { align: 'center', wordWrap: { width: 380 }, lineSpacing: 4 } as const;

/** HUD berjalan paralel dengan Game dan hanya mendengar EventBus (§6.3). */
export class HUDScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.HUD);
  }

  create(): void {
    const t = tr(this);
    const style = textStyle(8, TextColor.body);
    const hearts = this.add.graphics().setDepth(1);
    const score = this.add.text(620, 20, '', style).setOrigin(1, 0);
    const comboText = this.add.text(620, 32, '', textStyle(8, TextColor.accent)).setOrigin(1, 0);
    const wave = this.add.text(320, 20, '', style).setOrigin(0.5, 0);
    const dashBar = this.add.graphics();
    const abilityBar = this.add.graphics();
    // Power-up sementara: satu baris (bilah sisa waktu + nama) per power-up yang aktif.
    const powerBars = this.add.graphics();
    const powerLabels = Object.fromEntries(
      POWERUP_KINDS.map((k) => [
        k,
        this.add.text(70, 0, t(`powerup.${k}`), textStyle(8, TextColor.body)).setVisible(false),
      ]),
    );
    const banner = this.add
      .text(320, 150, '', textStyle(16, TextColor.body))
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(5);

    const bossBar = this.add.graphics();
    const bossName = this.add
      .text(320, 317, '', textStyle(8, TextColor.body))
      .setOrigin(0.5, 1)
      .setStroke('#2e222f', 3);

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
        score.setText(t('hud.score', { score: s }));
        comboText.setText(combo > 0 ? t('hud.combo', { combo, multiplier: mult }) : '');
      }),
      events.on('hud:wave', (w, total) =>
        wave.setText(
          w < 0 ? t('hud.boss') : w > 0 ? t('hud.wave', { wave: w, total }) : t('hud.ready'),
        ),
      ),
      events.on('hud:boss', (b) => {
        bossBar.clear();
        bossName.setText(b ? b.name.toUpperCase() : '');
        if (!b) return;
        const x = 160;
        const y = 320;
        const w = 320;
        bossBar.fillStyle(0x2e222f).fillRect(x - 2, y - 2, w + 4, 11);
        bossBar.fillStyle(0x45293f).fillRect(x, y, w, 7);
        bossBar.fillStyle(0xf04f78).fillRect(x, y, Math.ceil((w * b.hp) / b.maxHp), 7);
        // Penanda ambang fase.
        for (const t of b.phaseThresholds) {
          bossBar.fillStyle(0xffffff).fillRect(x + Math.round(w * t), y, 1, 7);
        }
      }),
      events.on('hud:powerups', (list) => {
        powerBars.clear();
        for (const label of Object.values(powerLabels)) label.setVisible(false);
        list.forEach(({ kind, left }, i) => {
          const y = 48 + i * 12;
          const color = POWERUP_COLOR[kind as PowerUpKind] ?? 0xffffff;
          powerBars.fillStyle(0x2e222f).fillRect(20, y, 44, 7);
          powerBars.fillStyle(color).fillRect(21, y + 1, Math.max(1, Math.round(42 * left)), 5);
          powerLabels[kind]?.setPosition(70, y - 1).setVisible(true);
        });
      }),
      events.on('hud:ability', (ready, id) => {
        abilityBar.clear();
        if (id === '') return;
        const color = id === 'net' ? 0x8fd3ff : 0xfca790;
        abilityBar.fillStyle(0x2e222f).fillRect(70, 36, 44, 5);
        abilityBar.fillStyle(ready >= 1 ? color : 0x4d6a73).fillRect(71, 37, 42 * ready, 3);
      }),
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

interface PauseData extends StageData {
  /** Ringkasan upgrade yang sedang dimiliki (GDD §3.10: loadout tampil di layar jeda). */
  upgrades: string[];
}

export class PauseScene extends Phaser.Scene {
  private data_!: PauseData;

  constructor() {
    super(SceneKeys.Pause);
  }

  init(data: PauseData): void {
    this.data_ = data;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);
    addPanel(this, 320, 182, 200, 150);
    const t = tr(this);
    addTitle(this, t('pause.title'), 128);
    const resume = (): void => {
      services(this).events.emit('game:resume');
      this.scene.resume(SceneKeys.Game);
      this.scene.stop();
    };
    const buttons = [
      new Button(this, 320, 164, t('pause.resume'), resume),
      new Button(this, 320, 194, t('pause.retry'), () => {
        this.scene.stop(SceneKeys.Game);
        const { stageId, characterId } = this.data_;
        this.scene.start(SceneKeys.Game, { stageId, characterId });
      }),
      new Button(this, 320, 224, t('pause.toMap'), () => {
        this.scene.stop(SceneKeys.Game);
        this.scene.start(SceneKeys.WorldMap, { characterId: this.data_.characterId });
      }),
    ];
    // Petunjuk di bawah layar game memudar; di layar jeda kontrol bisa dibaca lagi.
    addNote(this, t('game.controls'), 272);
    const loadout = this.data_.upgrades;
    if (loadout.length > 0)
      addNote(this, t('pause.loadout', { list: loadout.join(', ') }), 296).setWordWrapWidth(560);
    new MenuNav(this, buttons, { back: resume });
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
    const t = tr(this);
    addPanel(this, 320, 180, 420, 300);
    addTitle(this, t(r.win ? 'result.win' : 'result.lose'), 56).setColor(
      r.win ? TextColor.accent : TextColor.danger,
    );
    addNote(this, t('result.line', { stage: r.stageId, score: r.score }), 80);
    if (r.rank) {
      this.add
        .text(
          320,
          106,
          `RANK ${r.rank}`,
          textStyle(24, r.rank === 'S' ? TextColor.gold : TextColor.accent),
        )
        .setOrigin(0.5);
    }
    addNote(
      this,
      `${t('result.combo', { combo: r.bestCombo })}${r.newBest ? t('result.newBest') : ''}`,
      134,
    );
    this.add
      .text(
        320,
        148,
        t('result.memory', { earned: r.memory.earned, total: r.memory.total }),
        textStyle(8, TextColor.accent),
      )
      .setOrigin(0.5)
      .setName('result-memory');
    const next = r.win ? nextStage(STAGE_ORDER, r.stageId) : null;
    // Baris pengumuman bertumpuk dari atas; tiap baris hanya ada bila relevan.
    let y = 164;
    const announce = (text: string, color: string, name: string): void => {
      this.add
        .text(320, y, text, textStyle(8, color, WRAP))
        .setOrigin(0.5)
        .setName(name);
      y += 16;
    };
    if (r.newEntries.length > 0) {
      const names = r.newEntries.map((id) => findEntry(codexOf(this), id)?.name ?? id).join(', ');
      announce(t('result.newEntries', { names }), TextColor.gold, 'result-entries');
    }
    if (r.newCharacters.length > 0) {
      const names = r.newCharacters.map((id) => t(`char.${id}`)).join(', ');
      announce(t('result.newCharacters', { names }), TextColor.gold, 'result-characters');
    }
    if (r.win && (!next || worldOf(next) !== worldOf(r.stageId))) {
      announce(t('result.worldDone', { world: worldOf(r.stageId) }), TextColor.dim, 'result-world');
    }
    if (r.win && !next) {
      announce(
        t('result.comingSoon', { world: worldOf(r.stageId) + 1 }),
        TextColor.dim,
        'result-soon',
      );
    }
    if (r.fact) {
      const text = this.add
        .text(
          320,
          Math.max(198, y + 6),
          `${r.fact.entryName}: ${r.fact.text}`,
          textStyle(8, TextColor.body, WRAP),
        )
        .setOrigin(0.5, 0);
      this.add
        .text(
          320,
          text.y + text.height + 8,
          t('result.source', { source: r.fact.source }),
          textStyle(8, TextColor.dim, WRAP),
        )
        .setOrigin(0.5, 0);
    }
    const play = (stageId: string) => () =>
      this.scene.start(SceneKeys.Game, { stageId, characterId: this.characterId });
    const items: [string, () => void][] = [
      [t('result.retry'), play(r.stageId)],
      [
        t('result.toMap'),
        () => this.scene.start(SceneKeys.WorldMap, { characterId: this.characterId }),
      ],
    ];
    if (next) items.unshift([t('result.next', { stage: next }), play(next)]);
    const gap = 136;
    const buttons = items.map(([label, fn], i) => {
      const x = 320 + (i - (items.length - 1) / 2) * gap;
      return new Button(this, x, 308, label, fn, { width: 128 });
    });
    new MenuNav(this, buttons);
  }
}
