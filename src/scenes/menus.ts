import * as Phaser from 'phaser';
import { audioPreview } from '../assets/audioAssets';
import { SceneKeys } from '../config/constants';
import { CHARACTERS, STAGE_ORDER } from '../config/data';
import { isPlayable, newlyUnlocked } from '../core/characters';
import type { Settings } from '../core/save/SaveData';
import { sourceLabel } from '../core/codex';
import { BOSS_KINDS, CHARACTER_IDS } from '../core/data/schema';
import { isStageOpen, worldOf, worldsOf } from '../core/progress';
import { services } from '../managers/services';
import {
  CHARACTER_SPRITES,
  CHARACTER_STANDIN_TINT,
  ENTRY_SPRITE,
  PLAYER,
  SPRITES,
} from '../assets/manifest';
import { animKey } from '../managers/AnimationRegistry';
import { addNote, addPanel, addTitle, Button, buttonColumn } from '../ui/Button';
import { applyDocumentLang, codexOf, tr } from '../ui/i18n';
import { enterMenu } from '../ui/MenuBackdrop';
import { MenuNav } from '../ui/MenuNav';
import { TextColor, textStyle } from '../ui/theme';

/** Scene menu. UI kit: Kenney Pixel UI (CC0) diwarnai ulang + font Press Start 2P (OFL). */

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.Title);
  }

  create(): void {
    enterMenu(this);
    services(this).audio.playMusic('music_title');
    const t = tr(this);
    const logo = addTitle(this, 'BODY DEFENSE', 64);
    addNote(this, t('title.tagline'), 88);
    // Gerak pelan dan berkelanjutan (bukan kedip): logo naik-turun, musuh mengambang bergantian.
    const bob = (target: Phaser.GameObjects.Components.Transform, amount: number, delay = 0) =>
      this.tweens.add({
        targets: target,
        y: `+=${amount}`,
        duration: 1700,
        delay,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    bob(logo, 3);
    // Dekorasi: musuh World 1 beranimasi idle.
    [SPRITES.bacil, SPRITES.coccus, SPRITES.influenza].forEach((key, i) => {
      const sprite = this.add
        .sprite(240 + i * 80, 122, key, '0')
        .setScale(2)
        .play({ key: animKey(key, 'idle'), delay: i * 120 });
      bob(sprite, 4, i * 350);
    });
    const dev = import.meta.env.DEV;
    const items: [string, () => void][] = [
      [t('title.play'), () => this.scene.start(SceneKeys.CharacterSelect)],
      [t('title.codex'), () => this.scene.start(SceneKeys.Codex)],
      [t('title.memory'), () => this.scene.start(SceneKeys.ImmuneMemory)],
      [t('title.settings'), () => this.scene.start(SceneKeys.Settings)],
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
    addNote(this, t('title.hint'), 350);
  }
}

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.CharacterSelect);
  }

  create(): void {
    enterMenu(this);
    const svc = services(this);
    svc.audio.playMusic('music_title');
    const t = tr(this);
    addTitle(this, t('select.title'));
    // Save lama yang sudah memenuhi syarat tetapi belum tercatat: buka diam-diam (tanpa pengumuman).
    const pending = newlyUnlocked(
      CHARACTERS,
      svc.save.current.progress,
      svc.save.current.unlockedCharacters,
    );
    if (pending.length > 0) {
      void svc.save.update((d) => {
        d.unlockedCharacters = [...new Set([...d.unlockedCharacters, ...pending])];
      });
    }
    const unlocked = svc.save.current.unlockedCharacters;
    const defs = CHARACTER_IDS.map((id) => CHARACTERS[id]);
    const buttons = defs.map((def, i) => {
      const open = isPlayable(def, unlocked);
      const label = t(`char.${def.id}`);
      const b = new Button(
        this,
        190,
        110 + i * 32,
        open ? label : t('select.locked', { name: label }),
        () => {
          if (open) this.scene.start(SceneKeys.WorldMap, { characterId: def.id });
        },
        { width: 210 },
      );
      if (!open) b.setEnabled(false);
      return b;
    });
    // Cara membuka sel yang masih terkunci.
    const hints = defs
      .filter((def) => !isPlayable(def, unlocked))
      .map((def) =>
        def.available && def.unlockStage
          ? t('select.unlockHint', { name: t(`char.${def.id}`), stage: def.unlockStage })
          : t('select.comingSoon', { name: t(`char.${def.id}`) }),
      );
    this.add
      .text(
        190,
        214,
        hints.join('\n'),
        textStyle(8, TextColor.dim, { align: 'center', wordWrap: { width: 200 }, lineSpacing: 6 }),
      )
      .setOrigin(0.5, 0);

    // Pratinjau sel yang difokuskan: sprite + peran + kelebihan di atas; senjata dan kemampuan di bawah.
    addPanel(this, 470, 150, 250, 164);
    const body = this.add
      .sprite(392, 112, PLAYER.body, '0')
      .setScale(2)
      .play({ key: animKey(PLAYER.body, 'idle') });
    const eye = this.add.image(392 + 10, 112, PLAYER.eye, '0').setScale(2);
    const role = this.add.text(430, 96, '', textStyle(8, TextColor.gold));
    const perk = this.add.text(
      430,
      112,
      '',
      textStyle(8, TextColor.dim, { wordWrap: { width: 150 }, lineSpacing: 4 }),
    );
    const wrapped = { wordWrap: { width: 226 }, lineSpacing: 4 };
    const weapon = this.add.text(358, 150, '', textStyle(8, TextColor.body, wrapped));
    const ability = this.add.text(358, 182, '', textStyle(8, TextColor.accent, wrapped));
    const preview = [body, eye, role, weapon, perk, ability];
    const show = (i: number): void => {
      const def = defs[i];
      const visible = def !== undefined && isPlayable(def, unlocked);
      preview.forEach((o) => o.setVisible(visible));
      if (!visible) return;
      const look = CHARACTER_SPRITES[def.id];
      body.setTexture(look.body, '0').play(animKey(look.body, 'idle'));
      const standIn = CHARACTER_STANDIN_TINT[def.id];
      if (standIn === undefined) body.clearTint();
      else body.setTint(standIn);
      role.setText(t(`char.${def.id}.role`));
      weapon.setText(t(`char.${def.id}.weapon`));
      perk.setText(t(`char.${def.id}.perk`));
      ability.setText(t(`char.${def.id}.ability`));
    };
    const back = (): void => void this.scene.start(SceneKeys.Title);
    buttons.push(new Button(this, 320, 300, t('common.back'), back));
    new MenuNav(this, buttons, { back, onFocus: show });
  }
}

export class WorldMapScene extends Phaser.Scene {
  private characterId = 'neutrophil';
  private world: number | null = null;

  constructor() {
    super(SceneKeys.WorldMap);
  }

  init(data: { characterId?: string; world?: number }): void {
    this.characterId = data.characterId ?? this.characterId;
    this.world = data.world ?? null;
  }

  create(): void {
    enterMenu(this);
    services(this).audio.playMusic('music_title');
    const t = tr(this);
    const progress = services(this).save.current.progress;
    const worlds = worldsOf(STAGE_ORDER);
    const openOf = (id: string): boolean => isStageOpen(STAGE_ORDER, progress, id);
    // World awal: yang berisi stage terbuka pertama yang belum dimenangkan (atau yang terakhir terbuka).
    const todo = STAGE_ORDER.find((id) => openOf(id) && !progress[id]?.cleared);
    const lastOpen = [...STAGE_ORDER].reverse().find(openOf);
    const world = this.world ?? worldOf(todo ?? lastOpen ?? STAGE_ORDER[0]!);
    addTitle(this, t(`map.world.${world}`));

    const stages = STAGE_ORDER.filter((id) => worldOf(id) === world);
    const buttons: Button[] = [];
    stages.forEach((stageId, row) => {
      const open = openOf(stageId);
      const p = progress[stageId];
      const y = 110 + row * 40;
      const b = new Button(
        this,
        200,
        y,
        open ? stageId : t('map.locked', { stage: stageId }),
        () => {
          if (open) this.scene.start(SceneKeys.Game, { stageId, characterId: this.characterId });
        },
        { width: 130 },
      );
      if (!open) b.setEnabled(false);
      buttons.push(b);
      const previous = STAGE_ORDER[STAGE_ORDER.indexOf(stageId) - 1]!;
      const info = !open
        ? t('map.winFirst', { stage: previous })
        : p?.bestRank
          ? t('map.rankScore', { rank: p.bestRank, score: p.bestScore })
          : p?.cleared
            ? t('map.cleared')
            : '';
      this.add
        .text(
          275,
          y,
          `${t(`stage.${stageId}.name`)}\n${info}`,
          textStyle(8, open ? TextColor.body : TextColor.muted, { lineSpacing: 4 }),
        )
        .setOrigin(0, 0.5);
    });

    // Pindah world: tombol ke world sebelum/sesudahnya (nonaktif bila belum ada stage yang terbuka di sana).
    const switchTo = (target: number): void =>
      void this.scene.restart({ characterId: this.characterId, world: target });
    const tabs: Button[] = [];
    const prev = worlds[worlds.indexOf(world) - 1];
    const next = worlds[worlds.indexOf(world) + 1];
    const reachable = (w: number): boolean =>
      STAGE_ORDER.some((id) => worldOf(id) === w && openOf(id));
    if (prev !== undefined) {
      const b = new Button(this, 130, 64, t('map.tabPrev', { world: prev }), () => switchTo(prev), {
        width: 120,
      });
      b.setEnabled(reachable(prev));
      tabs.push(b);
    }
    if (next !== undefined) {
      const b = new Button(this, 510, 64, t('map.tabNext', { world: next }), () => switchTo(next), {
        width: 120,
      });
      b.setEnabled(reachable(next));
      tabs.push(b);
    }
    if (next === undefined) addNote(this, t('map.comingSoon', { world: world + 1 }), 244);
    addNote(this, t('map.memory', { memory: services(this).save.current.immuneMemory }), 266);
    const back = (): void => void this.scene.start(SceneKeys.CharacterSelect);
    const all = [...buttons, ...tabs, new Button(this, 320, 300, t('common.back'), back)];
    const focusRow = Math.max(
      0,
      stages.findIndex((id) => openOf(id) && !progress[id]?.cleared),
    );
    const lastRow = stages.reduce((n, id, i) => (openOf(id) ? i : n), 0);
    new MenuNav(this, all, {
      back,
      initial: stages.some((id) => openOf(id) && !progress[id]?.cleared) ? focusRow : lastRow,
    });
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
    enterMenu(this);
    svc.audio.playMusic('music_title');
    const t = tr(this);
    addTitle(this, t('codex.title'), 24);
    const unlocked = svc.save.current.codex;
    const entries = codexOf(this).entries;

    this.frame = this.add.graphics().setDepth(1);
    const entryButtons = entries.map((e, i) => {
      const open = unlocked.includes(e.id);
      return new Button(this, 105, 68 + i * 26, open ? e.name : '???', () => this.select(i), {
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
      .text(
        105,
        68 + entries.length * 26 + 4,
        t('codex.count', { count, total: entries.length }),
        left,
      )
      .setOrigin(0.5, 0);
    this.add.text(105, 270, codexOf(this).disclaimer, left).setOrigin(0.5, 0);
    const back = (): void => void this.scene.start(SceneKeys.Title);
    const backButton = new Button(this, 105, 336, t('common.back'), back, { width: 150 });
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
    const t = tr(this);
    const entries = codexOf(this).entries;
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
          t(BOSS_KINDS.includes(entry.id as 'sepsis') ? 'codex.lockedBoss' : 'codex.lockedKind'),
          textStyle(8, TextColor.dim, wrap(290)),
        ),
      );
      return;
    }
    add(this.add.text(310, 70, entry.name, textStyle(16, TextColor.accent)).setOrigin(0, 0.5));
    add(this.add.text(310, 90, entry.kind, textStyle(8, TextColor.dim)));
    const inGame = add(
      this.add.text(
        310,
        108,
        t('codex.inGame', { text: entry.inGame }),
        textStyle(8, TextColor.body, wrap(290)),
      ),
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
          t('codex.sources', {
            list: entry.facts.map((f, i) => `${i + 1} ${sourceLabel(f.source)}`).join(' · '),
          }),
          textStyle(8, TextColor.dim, wrap(390)),
        )
        .setName('codex-sources'),
    );
  }
}

export class SettingsScene extends Phaser.Scene {
  /** Tombol yang difokuskan; berubah saat layar dimuat ulang karena ganti bahasa. */
  private initialFocus = 0;

  constructor() {
    super(SceneKeys.Settings);
  }

  init(data: { focus?: number }): void {
    this.initialFocus = data.focus ?? 0;
  }

  create(): void {
    enterMenu(this);
    services(this).audio.playMusic('music_title');
    const t = tr(this);
    addTitle(this, t('settings.title'));
    const svc = services(this);
    const rows: Phaser.GameObjects.Text[] = [];
    const onOff = (on: boolean): string => (on ? 'ON' : 'OFF');
    const render = (): void => {
      const s = svc.save.current.settings;
      const lines = [
        t('settings.music', { value: `${Math.round(s.musicVolume * 100)}%` }),
        t('settings.sfx', { value: `${Math.round(s.sfxVolume * 100)}%` }),
        t('settings.shake', { value: onOff(s.screenShake) }),
        t('settings.flash', { value: onOff(s.reduceFlashes) }),
        t('settings.language', { value: t(`settings.langName.${s.language}`) }),
      ];
      lines.forEach((text, i) => rows[i]?.setText(text));
      svc.audio.setVolumes(s.musicVolume, s.sfxVolume);
    };
    const step = (v: number, d: number): number =>
      Math.round(Math.min(1, Math.max(0, v + d)) * 10) / 10;
    let nav: MenuNav | null = null;
    const change = (fn: (s: Settings) => void): void => {
      const before = svc.save.current.settings.language;
      void svc.save
        .update((draft) => fn(draft.settings))
        .then(() => {
          const after = svc.save.current.settings.language;
          svc.events.emit('settings:changed');
          if (after === before) return render();
          // Semua teks di layar ini berganti bahasa: bangun ulang, fokus tetap di baris yang sama.
          applyDocumentLang(after);
          this.scene.restart({ focus: nav?.focused ?? 0 });
        });
    };
    const toggleLanguage = (s: Settings): void =>
      void (s.language = s.language === 'id' ? 'en' : 'id');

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
      [() => change(toggleLanguage), () => change(toggleLanguage)],
    ];
    const buttons: Button[] = [];
    actions.forEach(([dec, inc], i) => {
      const y = 90 + i * 30;
      rows.push(this.add.text(170, y, '', textStyle(8, TextColor.body)).setOrigin(0, 0.5));
      buttons.push(new Button(this, 420, y, '-', dec, { width: 24 }));
      buttons.push(new Button(this, 452, y, '+', inc, { width: 24 }));
    });
    render();
    const back = (): void => void this.scene.start(SceneKeys.Title);
    buttons.push(new Button(this, 320, 300, t('common.back'), back));
    nav = new MenuNav(this, buttons, { back, initial: this.initialFocus });
  }
}
