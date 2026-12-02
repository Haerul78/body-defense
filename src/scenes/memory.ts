import * as Phaser from 'phaser';
import { SceneKeys } from '../config/constants';
import { GAMEPLAY } from '../config/data';
import { buyPerk, nextCost, percentText, perkLevel, refundAll, spentOn } from '../core/memory';
import { META_CAP, type MetaPerkDef } from '../core/data/schema';
import { services } from '../managers/services';
import { addNote, addTitle, Button } from '../ui/Button';
import { tr } from '../ui/i18n';
import { enterMenu } from '../ui/MenuBackdrop';
import { MenuNav } from '../ui/MenuNav';
import { TextColor, textStyle } from '../ui/theme';

const ROW_Y = 100;
const ROW_GAP = 36;

/** Jeda dash berkurang; selebihnya bertambah. */
const sign = (def: MetaPerkDef): string => (def.id === 'dashCooldown' ? '-' : '+');

/**
 * Layar Memori Imun: membelanjakan Memori hasil run untuk peningkatan permanen kecil (GDD §3.11).
 * Tiap peningkatan maksimal +15%; semua pembelian bisa dikembalikan penuh lewat "Atur Ulang".
 */
export class ImmuneMemoryScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.ImmuneMemory);
  }

  create(): void {
    const svc = services(this);
    const t = tr(this);
    enterMenu(this);
    svc.audio.playMusic('music_title');
    const perks = GAMEPLAY.meta.perks;
    const perkName = (def: MetaPerkDef): string => t(`perk.${def.id}.name`);
    addTitle(this, t('memory.title'), 26);
    const balance = this.add.text(320, 52, '', textStyle(8, TextColor.gold)).setOrigin(0.5);
    addNote(this, t('memory.note', { cap: META_CAP * 100 }), 70);

    const info: Phaser.GameObjects.Text[] = [];
    const note = this.add
      .text(320, 280, '', textStyle(8, TextColor.body, { align: 'center' }))
      .setOrigin(0.5);

    const render = (): void => {
      const save = svc.save.current;
      balance.setText(t('memory.balance', { memory: save.immuneMemory }));
      perks.forEach((def, i) => {
        const level = perkLevel(save.perks, def);
        const cost = nextCost(def, level);
        const now = level * def.amount;
        const head = t('memory.level', {
          level,
          max: def.maxLevel,
          desc: t(`perk.${def.id}.desc`),
          value: level > 0 ? `${sign(def)}${percentText(now)}` : t('memory.none'),
        });
        const tail =
          cost === null
            ? t('memory.max')
            : t('memory.next', { value: `${sign(def)}${percentText(now + def.amount)}`, cost });
        const color =
          cost === null
            ? TextColor.gold
            : save.immuneMemory >= cost
              ? TextColor.body
              : TextColor.dim;
        info[i]!.setText(`${head}\n${tail}`).setColor(color);
      });
    };

    const say = (text: string): void => void note.setText(text);

    const buy = (def: MetaPerkDef): void => {
      const save = svc.save.current;
      const r = buyPerk(perks, save.perks, save.immuneMemory, def.id);
      if (!r.ok) {
        svc.audio.playSfx('sfx_ui_click');
        say(
          r.reason === 'maxed'
            ? t('memory.maxed', { name: perkName(def) })
            : t('memory.poor', { cost: r.cost ?? 0 }),
        );
        return;
      }
      void svc.save.update((d) => {
        d.immuneMemory = r.balance;
        d.perks = r.levels;
      });
      svc.audio.playSfx('sfx_upgrade_pick');
      say(t('memory.bought', { name: perkName(def), level: r.level }));
      render();
    };

    const buttons: Button[] = perks.map((def, i) => {
      const y = ROW_Y + i * ROW_GAP;
      info.push(
        this.add
          .text(222, y, '', textStyle(8, TextColor.body, { lineSpacing: 6 }))
          .setOrigin(0, 0.5),
      );
      return new Button(this, 130, y, perkName(def), () => buy(def), { width: 150, silent: true });
    });

    const reset = new Button(
      this,
      250,
      312,
      t('memory.reset'),
      () => {
        const save = svc.save.current;
        const r = refundAll(perks, save.perks, save.immuneMemory);
        if (r.refunded === 0) {
          svc.audio.playSfx('sfx_ui_click');
          say(t('memory.nothing'));
          return;
        }
        void svc.save.update((d) => {
          d.immuneMemory = r.balance;
          d.perks = r.levels;
        });
        svc.audio.playSfx('sfx_upgrade_pick');
        say(t('memory.refunded', { memory: r.refunded }));
        render();
      },
      { width: 128, silent: true },
    );
    const back = (): void => void this.scene.start(SceneKeys.Title);
    const backButton = new Button(this, 390, 312, t('common.back'), back, { width: 128 });
    render();
    new MenuNav(this, [...buttons, reset, backButton], { back });
  }
}

/** Total Memori yang sudah dibelanjakan (untuk test dan debug). */
export function memorySpent(levels: Readonly<Record<string, number>>): number {
  return GAMEPLAY.meta.perks.reduce((n, d) => n + spentOn(d, perkLevel(levels, d)), 0);
}
