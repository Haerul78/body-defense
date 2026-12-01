import * as Phaser from 'phaser';
import { audioPreview } from '../assets/audioAssets';
import { SceneKeys } from '../config/constants';
import { STAGE_ORDER, STAGES } from '../config/data';
import type { Settings } from '../core/save/SaveData';
import { isStageOpen } from '../core/progress';
import { services } from '../managers/services';
import { SPRITES } from '../assets/manifest';
import { animKey } from '../managers/AnimationRegistry';
import { addNote, addPanel, addTitle, Button, buttonColumn } from '../ui/Button';
import { TextColor, textStyle } from '../ui/theme';

/** Scene menu. UI kit: Kenney Pixel UI (CC0) diwarnai ulang + font Press Start 2P (OFL). */

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Title);
  }

  create(): void {
    services(this).audio.playMusic('music_title');
    addTitle(this, 'BODY DEFENSE', 64);
    addNote(this, 'Pertahankan tubuh dari infeksi', 88);
    // Dekorasi: musuh World 1 beranimasi idle.
    [SPRITES.bacil, SPRITES.coccus, SPRITES.influenza].forEach((key, i) => {
      this.add
        .sprite(240 + i * 80, 122, key, '0')
        .setScale(2)
        .play({ key: animKey(key, 'idle'), delay: i * 120 });
    });
    const dev = import.meta.env.DEV;
    addPanel(this, 320, dev ? 238 : 224, 184, dev ? 160 : 104);
    const items: [string, () => void][] = [
      ['Main', () => this.scene.start(SceneKeys.CharacterSelect)],
      ['Ensiklopedia', () => this.scene.start(SceneKeys.Codex)],
      ['Pengaturan', () => this.scene.start(SceneKeys.Settings)],
    ];
    if (dev) {
      items.push(
        audioPreview()
          ? ['Dengar Audio', () => this.scene.start(SceneKeys.AssetPreview, { audio: true })]
          : ['Asset Preview', () => this.scene.start(SceneKeys.AssetPreview)],
      );
      // Pintasan playtest: langsung ke boss stage 1-3 tanpa membuka kunci.
      items.push([
        'Tes Boss',
        () => this.scene.start(SceneKeys.Game, { stageId: '1-3', startAtBoss: true }),
      ]);
    }
    buttonColumn(this, 182, items);
  }
}

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.CharacterSelect);
  }

  create(): void {
    services(this).audio.playMusic('music_title');
    addTitle(this, 'Pilih Sel Imun');
    const unlocked = services(this).save.current.unlockedCharacters;
    const chars: [id: string, label: string][] = [
      ['neutrophil', 'Neutrofil'],
      ['macrophage', 'Makrofag'],
      ['tcell', 'Sel T'],
    ];
    chars.forEach(([id, label], i) => {
      const open = unlocked.includes(id);
      const b = new Button(this, 320, 110 + i * 32, open ? label : `${label} (terkunci)`, () => {
        if (open) this.scene.start(SceneKeys.WorldMap, { characterId: id });
      });
      if (!open) b.setEnabled(false);
    });
    new Button(this, 320, 300, 'Kembali', () => this.scene.start(SceneKeys.Title));
  }
}

export class WorldMapScene extends Phaser.Scene {
  private characterId = 'neutrophil';

  constructor() {
    super(SceneKeys.WorldMap);
  }

  init(data: { characterId?: string }): void {
    this.characterId = data.characterId ?? this.characterId;
  }

  create(): void {
    services(this).audio.playMusic('music_title');
    addTitle(this, 'World 1 - Pembuluh Darah');
    const progress = services(this).save.current.progress;
    STAGE_ORDER.forEach((stageId, i) => {
      const open = isStageOpen(STAGE_ORDER, progress, stageId);
      const p = progress[stageId];
      const y = 100 + i * 40;
      const b = new Button(
        this,
        200,
        y,
        open ? stageId : `${stageId} (terkunci)`,
        () => {
          if (open) this.scene.start(SceneKeys.Game, { stageId, characterId: this.characterId });
        },
        { width: 130 },
      );
      if (!open) b.setEnabled(false);
      const info = !open
        ? `Menangkan ${STAGE_ORDER[i - 1]} dulu`
        : p?.bestRank
          ? `rank ${p.bestRank} - skor ${p.bestScore}`
          : p?.cleared
            ? 'selesai'
            : '';
      this.add
        .text(
          275,
          y,
          `${STAGES[stageId]!.name}\n${info}`,
          textStyle(8, open ? TextColor.body : TextColor.muted, { lineSpacing: 4 }),
        )
        .setOrigin(0, 0.5);
    });
    addNote(this, 'World 2 - Paru-paru: segera hadir', 244);
    new Button(this, 320, 300, 'Kembali', () => this.scene.start(SceneKeys.CharacterSelect));
  }
}

export class CodexScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Codex);
  }

  create(): void {
    services(this).audio.playMusic('music_title');
    addTitle(this, 'Ensiklopedia Patogen');
    const count = services(this).save.current.codex.length;
    addNote(
      this,
      `${count} entri terbuka.\nEntri terbuka saat musuh pertama kali dikalahkan (Phase F).`,
      150,
    );
    new Button(this, 320, 300, 'Kembali', () => this.scene.start(SceneKeys.Title));
  }
}

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Settings);
  }

  create(): void {
    services(this).audio.playMusic('music_title');
    addTitle(this, 'Pengaturan');
    const svc = services(this);
    const rows: Phaser.GameObjects.Text[] = [];
    const render = (): void => {
      const s = svc.save.current.settings;
      const lines = [
        `Musik : ${Math.round(s.musicVolume * 100)}%`,
        `SFX   : ${Math.round(s.sfxVolume * 100)}%`,
        `Guncangan layar : ${s.screenShake ? 'ON' : 'OFF'}`,
        `Kurangi kilatan : ${s.reduceFlashes ? 'ON' : 'OFF'}`,
        `Bahasa : ${s.language.toUpperCase()}`,
      ];
      lines.forEach((t, i) => rows[i]?.setText(t));
      svc.audio.setVolumes(s.musicVolume, s.sfxVolume);
    };
    const step = (v: number, d: number): number =>
      Math.round(Math.min(1, Math.max(0, v + d)) * 10) / 10;
    const change = (fn: (s: Settings) => void): void =>
      void svc.save
        .update((draft) => fn(draft.settings))
        .then(() => {
          render();
          svc.events.emit('settings:changed');
        });

    const actions: [() => void, () => void][] = [
      [
        () => change((s) => (s.musicVolume = step(s.musicVolume, -0.1))),
        () => change((s) => (s.musicVolume = step(s.musicVolume, 0.1))),
      ],
      [
        () => change((s) => (s.sfxVolume = step(s.sfxVolume, -0.1))),
        () => change((s) => (s.sfxVolume = step(s.sfxVolume, 0.1))),
      ],
      [
        () => change((s) => (s.screenShake = !s.screenShake)),
        () => change((s) => (s.screenShake = !s.screenShake)),
      ],
      [
        () => change((s) => (s.reduceFlashes = !s.reduceFlashes)),
        () => change((s) => (s.reduceFlashes = !s.reduceFlashes)),
      ],
      [
        () => change((s) => (s.language = s.language === 'id' ? 'en' : 'id')),
        () => change((s) => (s.language = s.language === 'id' ? 'en' : 'id')),
      ],
    ];
    actions.forEach(([dec, inc], i) => {
      const y = 90 + i * 30;
      rows.push(this.add.text(190, y, '', textStyle(8, TextColor.body)).setOrigin(0, 0.5));
      new Button(this, 420, y, '-', dec, { width: 24 });
      new Button(this, 452, y, '+', inc, { width: 24 });
    });
    render();
    new Button(this, 320, 300, 'Kembali', () => this.scene.start(SceneKeys.Title));
  }
}
