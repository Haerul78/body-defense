import * as Phaser from 'phaser';
import { audioPreview } from '../assets/audioAssets';
import { SceneKeys } from '../config/constants';
import { CODEX, STAGE_ORDER, STAGES } from '../config/data';
import type { Settings } from '../core/save/SaveData';
import { sourceLabel } from '../core/codex';
import { BOSS_KINDS } from '../core/data/schema';
import { isStageOpen } from '../core/progress';
import { services } from '../managers/services';
import { ENTRY_SPRITE, SPRITES } from '../assets/manifest';
import { animKey } from '../managers/AnimationRegistry';
import { addNote, addPanel, addTitle, Button, buttonColumn } from '../ui/Button';
import { MenuNav } from '../ui/MenuNav';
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
    const items: [string, () => void][] = [
      ['Main', () => this.scene.start(SceneKeys.CharacterSelect)],
      ['Ensiklopedia', () => this.scene.start(SceneKeys.Codex)],
      ['Memori Imun', () => this.scene.start(SceneKeys.ImmuneMemory)],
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
    // Menu dev lebih panjang: jarak dirapatkan agar tetap muat di bawah dekorasi dan di atas catatan.
    const gap = dev ? 24 : 28;
    const startY = dev ? 178 : 182;
    const lastY = startY + (items.length - 1) * gap;
    addPanel(this, 320, (startY + lastY) / 2, 184, lastY - startY + 44);
    const buttons = buttonColumn(this, startY, items, gap);
    new MenuNav(this, buttons);
    addNote(this, 'Mouse, atau panah/WASD + Enter. Gamepad: D-pad + A.', 350);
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
    const buttons = chars.map(([id, label], i) => {
      const open = unlocked.includes(id);
      const b = new Button(this, 320, 110 + i * 32, open ? label : `${label} (terkunci)`, () => {
        if (open) this.scene.start(SceneKeys.WorldMap, { characterId: id });
      });
      if (!open) b.setEnabled(false);
      return b;
    });
    const back = (): void => void this.scene.start(SceneKeys.Title);
    buttons.push(new Button(this, 320, 300, 'Kembali', back));
    new MenuNav(this, buttons, { back });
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
    const buttons: Button[] = [];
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
      buttons.push(b);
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
    addNote(
      this,
      `Memori Imun: ${services(this).save.current.immuneMemory} (belanja di menu utama)`,
      266,
    );
    const back = (): void => void this.scene.start(SceneKeys.CharacterSelect);
    buttons.push(new Button(this, 320, 300, 'Kembali', back));
    // Fokus awal: stage terbuka pertama yang belum dimenangkan, atau yang terakhir terbuka.
    const open = STAGE_ORDER.map((id) => isStageOpen(STAGE_ORDER, progress, id));
    const todo = STAGE_ORDER.findIndex((id, i) => open[i] && !progress[id]?.cleared);
    new MenuNav(this, buttons, { back, initial: todo >= 0 ? todo : open.lastIndexOf(true) });
  }
}

/** Panel detail Ensiklopedia (koordinat logis). */
const CODEX_PANEL = { x: 417, y: 186, w: 414, h: 284 };

export class CodexScene extends Phaser.Scene {
  private buttons: Button[] = [];
  private frame!: Phaser.GameObjects.Graphics;
  private detail!: Phaser.GameObjects.Container;
  private selected = 0;

  constructor() {
    super(SceneKeys.Codex);
  }

  create(): void {
    const svc = services(this);
    svc.audio.playMusic('music_title');
    addTitle(this, 'Ensiklopedia Patogen', 24);
    const unlocked = svc.save.current.codex;
    const entries = CODEX.entries;

    this.frame = this.add.graphics().setDepth(1);
    const entryButtons = entries.map((e, i) => {
      const open = unlocked.includes(e.id);
      return new Button(this, 105, 78 + i * 30, open ? e.name : '???', () => this.select(i), {
        width: 150,
        silent: true,
      });
    });
    this.buttons = entryButtons;
    const count = entries.filter((e) => unlocked.includes(e.id)).length;
    const left = textStyle(8, TextColor.dim, {
      align: 'center',
      wordWrap: { width: 150 },
      lineSpacing: 4,
    });
    this.add
      .text(105, 78 + entries.length * 30 + 2, `${count}/${entries.length} entri terbuka`, left)
      .setOrigin(0.5, 0);
    this.add.text(105, 230, CODEX.disclaimer, left).setOrigin(0.5, 0);
    const back = (): void => void this.scene.start(SceneKeys.Title);
    const backButton = new Button(this, 105, 320, 'Kembali', back, { width: 150 });
    addPanel(this, CODEX_PANEL.x, CODEX_PANEL.y, CODEX_PANEL.w, CODEX_PANEL.h).setDepth(-1);
    this.detail = this.add.container(0, 0);

    // Fokus di daftar = entri yang tampil di panel detail (juga saat mouse melintas).
    const first = entries.findIndex((e) => unlocked.includes(e.id));
    new MenuNav(this, [...entryButtons, backButton], {
      back,
      initial: first < 0 ? 0 : first,
      onFocus: (i) => i < entries.length && this.select(i),
    });
  }

  private select(index: number): void {
    const entries = CODEX.entries;
    this.selected = ((index % entries.length) + entries.length) % entries.length;
    const entry = entries[this.selected]!;
    const open = services(this).save.current.codex.includes(entry.id);

    const b = this.buttons[this.selected]!;
    this.frame
      .clear()
      .lineStyle(2, 0xf9c22b)
      .strokeRect(b.x - 77, b.y - 13, 154, 26);

    this.detail.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.detail.add(o);
      return o;
    };
    const texture = ENTRY_SPRITE[entry.id];
    const frameW = this.textures.getFrame(texture, '0').width;
    const sprite = add(
      this.add.sprite(258, 98, texture, '0').setScale(Math.max(1, Math.floor(80 / frameW))),
    );
    if (open) sprite.play({ key: animKey(texture, 'idle'), repeat: -1 });
    // Belum terbuka: hanya siluet.
    else sprite.setTint(0x4a2335).setTintMode(Phaser.TintModes.FILL);

    const wrap = (width: number) => ({ wordWrap: { width }, lineSpacing: 4 });
    if (!open) {
      add(this.add.text(310, 70, '???', textStyle(16, TextColor.muted)).setOrigin(0, 0.5));
      add(
        this.add.text(
          310,
          96,
          `Kalahkan ${BOSS_KINDS.includes(entry.id as 'sepsis') ? 'boss ini' : 'jenis ini'} sekali untuk membuka entrinya.`,
          textStyle(8, TextColor.dim, wrap(290)),
        ),
      );
      return;
    }
    add(this.add.text(310, 70, entry.name, textStyle(16, TextColor.accent)).setOrigin(0, 0.5));
    add(this.add.text(310, 90, entry.kind, textStyle(8, TextColor.dim)));
    const inGame = add(
      this.add.text(310, 108, `Di game: ${entry.inGame}`, textStyle(8, TextColor.body, wrap(290))),
    );
    // Tiap blok mengikuti tinggi blok di atasnya, sehingga tidak ada yang bertumpuk.
    let y = Math.max(inGame.y + inGame.height, sprite.y + sprite.displayHeight / 2) + 12;
    entry.facts.forEach((f, i) => {
      const text = add(
        this.add
          .text(222, y, `${i + 1}. ${f.text}`, textStyle(8, TextColor.body, wrap(390)))
          .setName('codex-fact'),
      );
      y += text.height + 8;
    });
    add(
      this.add
        .text(
          222,
          y + 2,
          `Sumber: ${entry.facts.map((f, i) => `${i + 1} ${sourceLabel(f.source)}`).join(' · ')}`,
          textStyle(8, TextColor.dim, wrap(390)),
        )
        .setName('codex-sources'),
    );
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
    const buttons: Button[] = [];
    actions.forEach(([dec, inc], i) => {
      const y = 90 + i * 30;
      rows.push(this.add.text(190, y, '', textStyle(8, TextColor.body)).setOrigin(0, 0.5));
      buttons.push(new Button(this, 420, y, '-', dec, { width: 24 }));
      buttons.push(new Button(this, 452, y, '+', inc, { width: 24 }));
    });
    render();
    const back = (): void => void this.scene.start(SceneKeys.Title);
    buttons.push(new Button(this, 320, 300, 'Kembali', back));
    new MenuNav(this, buttons, { back });
  }
}
