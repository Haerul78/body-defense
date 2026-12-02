import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import codexEnRaw from '../../src/data/codex.en.json';
import codexIdRaw from '../../src/data/codex.json';
import enDict from '../../src/data/i18n/en.json';
import idDict from '../../src/data/i18n/id.json';
import gameplayRaw from '../../src/data/gameplay.json';
import stagesRaw from '../../src/data/stages.json';
import {
  BOSS_KINDS,
  META_PERK_IDS,
  POWERUP_KINDS,
  UPGRADE_IDS,
  validateCodex,
} from '../../src/core/data/schema';
import {
  checkDicts,
  createTranslator,
  format,
  placeholders,
  type Dicts,
} from '../../src/core/i18n';

const dicts: Dicts = { id: idDict, en: enDict };

describe('format dan placeholders', () => {
  it('mengisi penanda, termasuk angka dan nilai 0', () => {
    expect(format('Skor {score} / {max}', { score: 0, max: 5 })).toBe('Skor 0 / 5');
  });

  it('penanda tanpa nilai dibiarkan terlihat, tanpa parameter teks tidak berubah', () => {
    expect(format('Halo {nama}', {})).toBe('Halo {nama}');
    expect(format('Halo {nama}')).toBe('Halo {nama}');
  });

  it('nilai yang berisi kurung kurawal tidak diisi ulang', () => {
    expect(format('{a} {b}', { a: '{b}', b: 'x' })).toBe('{b} x');
  });

  it('placeholders: urut dan tanpa duplikat', () => {
    expect(placeholders('{b} dan {a} lalu {b}')).toEqual(['a', 'b']);
    expect(placeholders('tanpa penanda')).toEqual([]);
  });
});

describe('createTranslator', () => {
  const sample: Dicts = {
    id: { a: 'satu {n}', b: 'hanya id' },
    en: { a: 'one {n}' },
  };

  it('memakai bahasa yang diminta', () => {
    expect(createTranslator(sample, 'en')('a', { n: 1 })).toBe('one 1');
    expect(createTranslator(sample, 'id')('a', { n: 1 })).toBe('satu 1');
  });

  it('kunci yang belum diterjemahkan jatuh ke Indonesia, lalu ke kunci itu sendiri', () => {
    expect(createTranslator(sample, 'en')('b')).toBe('hanya id');
    expect(createTranslator(sample, 'en')('tidak.ada')).toBe('tidak.ada');
  });
});

describe('checkDicts', () => {
  it('kamus yang dikirim bersama game lengkap dan penandanya sama', () => {
    expect(checkDicts(dicts)).toEqual([]);
  });

  it('mendeteksi kunci hilang, kunci berlebih, teks kosong, dan penanda beda', () => {
    const bad: Dicts = {
      id: { a: 'x {n}', b: 'y', c: 'z {m}' },
      en: { a: 'x', c: ' ', d: 'asing' },
    };
    const problems = checkDicts(bad).join('\n');
    expect(problems).toMatch(/en: kunci "b" belum ada/);
    expect(problems).toMatch(/en: kunci "d" tidak ada di id/);
    expect(problems).toMatch(/en: kunci "c" kosong/);
    expect(problems).toMatch(/en: penanda "a" berbeda/);
  });
});

describe('kamus mencakup semua data permainan', () => {
  const keys = new Set(Object.keys(idDict));

  it('tiap upgrade, peningkatan permanen, stage, boss, dan karakter punya nama (dan deskripsi)', () => {
    for (const id of UPGRADE_IDS) {
      expect(keys.has(`upgrade.${id}.name`), `upgrade.${id}.name`).toBe(true);
      expect(keys.has(`upgrade.${id}.desc`), `upgrade.${id}.desc`).toBe(true);
    }
    for (const id of META_PERK_IDS) {
      expect(keys.has(`perk.${id}.name`), `perk.${id}.name`).toBe(true);
      expect(keys.has(`perk.${id}.desc`), `perk.${id}.desc`).toBe(true);
    }
    for (const id of POWERUP_KINDS) expect(keys.has(`powerup.${id}`), `powerup.${id}`).toBe(true);
    for (const id of Object.keys(stagesRaw)) expect(keys.has(`stage.${id}.name`), id).toBe(true);
    for (const id of BOSS_KINDS) expect(keys.has(`boss.${id}.name`), id).toBe(true);
    for (const id of ['neutrophil', 'macrophage', 'tcell'])
      expect(keys.has(`char.${id}`)).toBe(true);
    expect(Object.keys(gameplayRaw.bosses)).toEqual([...BOSS_KINDS]);
  });

  it('setiap kunci yang dipakai di kode ada di kamus, dan tidak ada kunci yatim', () => {
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.name.endsWith('.ts')) files.push(full);
      }
    };
    walk('src');
    const source = files.map((f) => readFileSync(f, 'utf8')).join('\n');
    const used = new Set(
      [...source.matchAll(/(?:\bt|tr\(this\))\('([\w.-]+)'/g)].map((m) => m[1]!),
    );
    // Kunci yang dirangkai dari id (t(`upgrade.${id}.name`) dst.) dicakup test di atas.
    const dynamic =
      /^(upgrade\.\w+\.(name|desc)|perk\.\w+\.(name|desc)|powerup\.\w+|stage\.[\w-]+\.name|boss\.\w+\.name|char\.\w+(\.(role|weapon|perk|ability))?|settings\.langName\.\w+|map\.world\.\d+|result\.(win|lose)|codex\.locked\w+)$/;
    for (const key of used) expect(keys.has(key), `dipakai tetapi tidak ada: ${key}`).toBe(true);
    const orphans = [...keys].filter((k) => !used.has(k) && !dynamic.test(k));
    expect(orphans, `kunci tidak dipakai: ${orphans.join(', ')}`).toEqual([]);
  });
});

describe('Ensiklopedia Inggris', () => {
  const id = validateCodex(codexIdRaw);
  const en = validateCodex(codexEnRaw);

  it('memuat entri yang sama dengan urutan yang sama', () => {
    expect(en.entries.map((e) => e.id)).toEqual(id.entries.map((e) => e.id));
  });

  it('tiap fakta bersumber sama persis dengan versi Indonesia (hanya teksnya berbeda)', () => {
    for (const [i, entry] of en.entries.entries()) {
      const base = id.entries[i]!;
      expect(entry.facts.length, entry.id).toBe(base.facts.length);
      entry.facts.forEach((f, j) =>
        expect(f.source, `${entry.id} #${j + 1}`).toEqual(base.facts[j]!.source),
      );
    }
    expect(en.checkedAt).toBe(id.checkedAt);
  });

  it('semua teks benar-benar diterjemahkan (tidak ada yang sama dengan versi Indonesia)', () => {
    for (const [i, entry] of en.entries.entries()) {
      const base = id.entries[i]!;
      // "Virus" sama di kedua bahasa; selebihnya harus berbeda.
      if (base.kind !== 'Virus') expect(entry.kind).not.toBe(base.kind);
      expect(entry.inGame).not.toBe(base.inGame);
      entry.facts.forEach((f, j) => expect(f.text).not.toBe(base.facts[j]!.text));
    }
    expect(en.disclaimer).not.toBe(id.disclaimer);
  });
});
