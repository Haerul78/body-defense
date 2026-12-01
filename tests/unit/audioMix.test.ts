import { describe, expect, it } from 'vitest';
import { MUSIC_KEYS, panFor, SFX, SfxThrottle } from '../../src/core/audioMix';
import { parseBar, renderSong, SONGS, songSeconds } from '../../tools/audio/music';
import { renderSfx, SFX_DEFS } from '../../tools/audio/sfx';
import { SR } from '../../tools/audio/synth';

describe('daftar bunyi', () => {
  it('game dan generator memakai daftar key yang sama', () => {
    expect(Object.keys(SFX).sort()).toEqual(Object.keys(SFX_DEFS).sort());
    expect([...MUSIC_KEYS].sort()).toEqual(Object.keys(SONGS).sort());
  });

  it('volume relatif di rentang 0..1', () => {
    for (const mix of Object.values(SFX)) {
      expect(mix.volume).toBeGreaterThan(0);
      expect(mix.volume).toBeLessThanOrEqual(1);
    }
  });
});

describe('generator', () => {
  it('setiap SFX terdengar, tidak NaN, dan pendek (<= 2 detik)', () => {
    for (const id of Object.keys(SFX_DEFS)) {
      const s = renderSfx(id);
      expect(s.every(Number.isFinite), id).toBe(true);
      expect(Math.max(...s.map(Math.abs)), id).toBeGreaterThan(0.05);
      expect(s.length / SR, id).toBeLessThanOrEqual(2);
    }
  });

  it('render deterministik', () => {
    expect(renderSfx('sfx_boss_death')).toEqual(renderSfx('sfx_boss_death'));
  });

  it('tiap lagu 60-180 detik dan panjang buffer tepat', () => {
    for (const [id, song] of Object.entries(SONGS)) {
      const seconds = songSeconds(song);
      expect(seconds, id).toBeGreaterThanOrEqual(60);
      expect(seconds, id).toBeLessThanOrEqual(180);
      expect(renderSong(id).length, id).toBe(Math.round(seconds * SR));
    }
    // Merender ±200 detik audio: lewat dari batas bawaan 5 detik bila mesin sibuk.
  }, 30_000);

  it('bar melodi yang tidak berjumlah 16 langkah ditolak', () => {
    expect(() => parseBar('C4:8 D4:4')).toThrow(/16 langkah/);
    expect(parseBar('C4:8 -:8').map((n) => [n.at, n.note])).toEqual([
      [0, 'C4'],
      [8, null],
    ]);
  });
});

describe('SfxThrottle', () => {
  it('menahan bunyi yang sama sampai jaraknya lewat, per key', () => {
    const t = new SfxThrottle();
    expect(t.tryPlay('a', 0, 50)).toBe(true);
    expect(t.tryPlay('a', 30, 50)).toBe(false);
    expect(t.tryPlay('b', 30, 50)).toBe(true);
    expect(t.tryPlay('a', 55, 50)).toBe(true);
  });
});

describe('panFor', () => {
  it('kiri negatif, tengah nol, kanan positif, dibatasi 0,6', () => {
    expect(panFor(0, 640)).toBe(-0.6);
    expect(panFor(320, 640)).toBe(0);
    expect(panFor(9999, 640)).toBe(0.6);
  });
});
