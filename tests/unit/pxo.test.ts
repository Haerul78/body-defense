import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { convertPxo, PxoError, readPxo, type PxoProject } from '../../tools/lib/pxo.ts';

/** Profil default Pixelorama v1.2.4 (nilai disimpan dengan var_to_str). */
const defaultProfile = {
  orientation: '0',
  lines_count: '1',
  frame_current_tag: '0',
  direction: '0',
  repeat_count: '0',
  file_name: '"neutrophil"',
};

const project = (over: Partial<PxoProject> = {}): PxoProject => ({
  size_x: 32,
  size_y: 32,
  fps: 10,
  frames: [{ duration: 1 }, { duration: 1.5 }, { duration: 0.8 }, { duration: 0.8 }],
  tags: [
    { name: 'idle', from: 1, to: 2 },
    { name: 'hit', from: 3, to: 4 },
  ],
  export_profile: defaultProfile,
  ...over,
});

describe('convertPxo', () => {
  it('menghasilkan JSON format Aseprite yang cocok dengan createFromAseprite Phaser', () => {
    const json = convertPxo(project(), { imageName: 'neutrophil.png' });
    expect(Object.keys(json.frames)).toEqual(['0', '1', '2', '3']);
    expect(json.frames['1']?.frame).toEqual({ x: 32, y: 0, w: 32, h: 32 });
    expect(Object.values(json.frames).map((f) => f.duration)).toEqual([100, 150, 80, 80]);
    expect(json.meta.frameTags).toEqual([
      { name: 'idle', from: 0, to: 1, direction: 'forward' },
      { name: 'hit', from: 2, to: 3, direction: 'forward' },
    ]);
    expect(json.meta.size).toEqual({ w: 128, h: 32 });
    expect(json.meta.image).toBe('neutrophil.png');
  });

  it('mengalikan koordinat dengan scale', () => {
    const json = convertPxo(project(), { imageName: 'x.png', scale: 2 });
    expect(json.frames['3']?.frame).toEqual({ x: 192, y: 0, w: 64, h: 64 });
    expect(json.meta.size).toEqual({ w: 256, h: 64 });
  });

  it.each([
    ['orientation', '1'],
    ['lines_count', '2'],
    ['frame_current_tag', '2'],
    ['direction', '2'],
    ['repeat_count', '1'],
  ])('menolak profil ekspor non-strip: %s=%s', (key, val) => {
    const p = project({ export_profile: { ...defaultProfile, [key]: val } });
    expect(() => convertPxo(p, { imageName: 'x.png' })).toThrow(PxoError);
  });

  it('menolak tag di luar rentang atau bernama ganda', () => {
    expect(() =>
      convertPxo(project({ tags: [{ name: 'idle', from: 3, to: 9 }] }), { imageName: 'x.png' }),
    ).toThrow(/di luar/);
    expect(() =>
      convertPxo(
        project({
          tags: [
            { name: 'idle', from: 1, to: 1 },
            { name: 'idle', from: 2, to: 2 },
          ],
        }),
        { imageName: 'x.png' },
      ),
    ).toThrow(/ganda/);
  });

  it('membaca data.json dari arsip .pxo (zip)', () => {
    const zip = zipSync({
      'data.json': strToU8(JSON.stringify(project())),
      mimetype: strToU8('application/x-pixelorama'),
    });
    expect(readPxo(zip).frames).toHaveLength(4);
    expect(() => readPxo(strToU8('bukan zip'))).toThrow(PxoError);
  });
});
