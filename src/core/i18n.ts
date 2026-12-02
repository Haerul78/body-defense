/**
 * Terjemahan (id/en) — logika murni (tanpa Phaser). Kamus datar `kunci -> teks` ada di
 * `src/data/i18n/<bahasa>.json`; teks boleh memuat penanda `{nama}` yang diisi saat dipanggil.
 * Bahasa Indonesia adalah bahasa utama: kunci yang belum ada di bahasa lain jatuh ke Indonesia,
 * lalu ke kuncinya sendiri (kelihatan jelas di layar), dan `checkDicts` menjaganya tetap lengkap.
 */
import type { Language } from './save/SaveData';

export const LANGUAGES: readonly Language[] = ['id', 'en'];

export type Dict = Readonly<Record<string, string>>;
export type Dicts = Readonly<Record<Language, Dict>>;
export type Params = Readonly<Record<string, string | number>>;
export type Translator = (key: string, params?: Params) => string;

const PLACEHOLDER = /\{(\w+)\}/g;

/** Mengisi penanda `{nama}`; penanda tanpa nilai dibiarkan apa adanya (terlihat sebagai bug). */
export function format(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

/** Nama penanda dalam satu teks, urut dan tanpa duplikat. */
export function placeholders(template: string): string[] {
  return [...new Set([...template.matchAll(PLACEHOLDER)].map((m) => m[1]!))].sort();
}

export function createTranslator(dicts: Dicts, lang: Language): Translator {
  return (key, params) => format(dicts[lang][key] ?? dicts.id[key] ?? key, params);
}

/**
 * Masalah pada pasangan kamus; daftar kosong = lengkap. Memeriksa: kunci hilang di salah satu
 * bahasa, teks kosong, dan penanda `{...}` yang berbeda antar bahasa (mis. angka yang tak terisi).
 */
export function checkDicts(dicts: Dicts): string[] {
  const problems: string[] = [];
  const base = dicts.id;
  for (const lang of LANGUAGES) {
    const dict = dicts[lang];
    for (const key of Object.keys(base)) {
      if (!(key in dict)) problems.push(`${lang}: kunci "${key}" belum ada`);
    }
    for (const [key, text] of Object.entries(dict)) {
      if (!(key in base)) problems.push(`${lang}: kunci "${key}" tidak ada di id`);
      else if (text.trim() === '') problems.push(`${lang}: kunci "${key}" kosong`);
      else if (placeholders(text).join() !== placeholders(base[key]!).join()) {
        problems.push(`${lang}: penanda "${key}" berbeda dari id`);
      }
    }
  }
  return problems;
}
