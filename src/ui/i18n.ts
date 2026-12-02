import type * as Phaser from 'phaser';
import { CODEX_BY_LANG, translator } from '../config/data';
import type { CodexData } from '../core/data/schema';
import type { Translator } from '../core/i18n';
import type { Language } from '../core/save/SaveData';
import { services } from '../managers/services';

/** Bahasa yang sedang dipilih pemain (dari save). */
export const currentLang = (scene: Phaser.Scene): Language =>
  services(scene).save.current.settings.language;

/** Penerjemah untuk bahasa saat ini; panggil ulang tiap scene dibuat agar mengikuti pengaturan. */
export const tr = (scene: Phaser.Scene): Translator => translator(currentLang(scene));

export const codexOf = (scene: Phaser.Scene): CodexData => CODEX_BY_LANG[currentLang(scene)];

/** Atribut `lang` pada dokumen (pembaca layar, terjemahan otomatis browser). */
export function applyDocumentLang(lang: Language): void {
  document.documentElement.lang = lang;
}
