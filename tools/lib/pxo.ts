/**
 * Konverter proyek Pixelorama (.pxo) -> JSON sheet format Aseprite (json-hash) untuk Phaser.
 * Dasar: source Pixelorama v1.2.4 (Project.serialize, Export.ExportProfile, process_spritesheet)
 * dan Phaser 4.2.1 AnimationManager.createFromAseprite. Lihat docs/10-addendum-a.md §A.2.
 *
 * Asumsi layout (diverifikasi dari source v1.2.4): export_profile default
 * (orientation COLUMNS, lines_count 1) menghasilkan SATU STRIP HORIZONTAL, frame i di x = i*W.
 * Profil lain ditolak agar koordinat tidak pernah ditebak.
 */
import { unzipSync, strFromU8 } from 'fflate';

export interface PxoTag {
  name: string;
  from: number; // 1-based, inklusif
  to: number;
}

export interface PxoProject {
  size_x: number;
  size_y: number;
  fps: number;
  frames: { duration: number }[];
  tags: PxoTag[];
  export_profile?: Record<string, string>;
}

export interface AsepriteFrame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: false;
  trimmed: false;
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
  duration: number;
}

export interface AsepriteJson {
  frames: Record<string, AsepriteFrame>;
  meta: {
    app: string;
    version: string;
    image: string;
    format: 'RGBA8888';
    size: { w: number; h: number };
    scale: string;
    frameTags: { name: string; from: number; to: number; direction: 'forward' }[];
  };
}

export class PxoError extends Error {}

/** Membaca data.json dari arsip .pxo (ZIP). */
export function readPxo(bytes: Uint8Array): PxoProject {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === 'data.json' });
  } catch (e) {
    throw new PxoError(`Bukan arsip .pxo yang valid: ${(e as Error).message}`);
  }
  const data = files['data.json'];
  if (!data) throw new PxoError('data.json tidak ditemukan di dalam .pxo');
  return JSON.parse(strFromU8(data)) as PxoProject;
}

/** Nilai export_profile disimpan dengan var_to_str Godot ("0", "false", "\"nama\""). */
function profileInt(profile: Record<string, string> | undefined, key: string, def: number): number {
  const raw = profile?.[key];
  if (raw === undefined) return def;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new PxoError(`export_profile.${key} tidak dapat dibaca: ${raw}`);
  return n;
}

/** Menolak profil ekspor yang menghasilkan layout selain strip horizontal penuh. */
export function assertStripProfile(p: PxoProject): void {
  const prof = p.export_profile;
  const checks: [key: string, expected: number, meaning: string][] = [
    ['orientation', 0, 'Orientation harus COLUMNS'],
    ['lines_count', 1, 'Jumlah baris (lines_count) harus 1'],
    ['frame_current_tag', 0, 'Ekspor harus "semua frame" (bukan tag/terpilih)'],
    ['direction', 0, 'Arah ekspor harus forward'],
    ['repeat_count', 0, 'repeat_count harus 0'],
  ];
  for (const [key, expected, meaning] of checks) {
    const v = profileInt(prof, key, expected);
    if (v !== expected) {
      throw new PxoError(
        `${meaning} (export_profile.${key}=${v}). Atur ulang di dialog Export Pixelorama lalu simpan .pxo.`,
      );
    }
  }
}

export interface ConvertOptions {
  /** Nama file PNG sheet (ditulis ke meta.image). */
  imageName: string;
  /** Skala ekspor bulat (sama dengan --scale CLI Pixelorama). Default 1. */
  scale?: number;
}

export function convertPxo(p: PxoProject, opts: ConvertOptions): AsepriteJson {
  const scale = opts.scale ?? 1;
  if (!Number.isInteger(scale) || scale < 1) throw new PxoError(`scale harus bilangan bulat >= 1`);
  if (!(p.size_x > 0 && p.size_y > 0)) throw new PxoError('Ukuran kanvas tidak valid');
  if (!(p.fps > 0)) throw new PxoError('fps proyek tidak valid');
  if (!Array.isArray(p.frames) || p.frames.length === 0) throw new PxoError('Proyek tanpa frame');
  assertStripProfile(p);

  const W = p.size_x * scale;
  const H = p.size_y * scale;
  const frames: Record<string, AsepriteFrame> = {};
  p.frames.forEach((f, i) => {
    const mult = typeof f.duration === 'number' && f.duration > 0 ? f.duration : 1;
    frames[String(i)] = {
      frame: { x: i * W, y: 0, w: W, h: H },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: W, h: H },
      sourceSize: { w: W, h: H },
      duration: Math.round((mult * 1000) / p.fps),
    };
  });

  const seen = new Set<string>();
  const frameTags = (p.tags ?? []).map((t) => {
    if (!t.name) throw new PxoError('Tag tanpa nama');
    if (seen.has(t.name)) throw new PxoError(`Nama tag ganda: ${t.name}`);
    seen.add(t.name);
    if (!(t.from >= 1 && t.to >= t.from && t.to <= p.frames.length)) {
      throw new PxoError(
        `Rentang tag "${t.name}" (${t.from}-${t.to}) di luar 1-${p.frames.length}`,
      );
    }
    return { name: t.name, from: t.from - 1, to: t.to - 1, direction: 'forward' as const };
  });

  return {
    frames,
    meta: {
      app: 'body-defense/tools/pxo-to-aseprite-json',
      version: '1',
      image: opts.imageName,
      format: 'RGBA8888',
      size: { w: W * p.frames.length, h: H },
      scale: '1',
      frameTags,
    },
  };
}
