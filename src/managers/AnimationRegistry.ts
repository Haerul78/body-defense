import type * as Phaser from 'phaser';

/** Bentuk minimal JSON sheet format Aseprite (json-hash) yang dibaca Phaser. */
export interface AsepriteSheetJson {
  frames: Record<string, { duration?: number }>;
  meta: { frameTags?: { name: string; from: number; to: number; direction?: string }[] };
}

export interface RegisterOptions {
  /** Tag yang diputar berulang. Tag lain diputar sekali (death, hit, attack, spawn). */
  loopTags?: readonly string[];
}

const DEFAULT_LOOP_TAGS = ['idle', 'move'] as const;

/** Nama animasi global: `<textureKey>_<tag>` (mis. `char_neutrophil_idle`). */
export const animKey = (textureKey: string, tag: string): string => `${textureKey}_${tag}`;

/**
 * Seperti `anims.createFromAseprite`, tetapi memberi prefix key tekstur pada nama animasi
 * (createFromAseprite bawaan memakai nama tag mentah sehingga `idle` milik dua karakter bentrok)
 * dan mengatur `repeat` sesuai daftar tag loop.
 * Logika frame & durasi sengaja meniru Phaser 4.2.1 AnimationManager.createFromAseprite.
 */
export function registerAsepriteAnimations(
  scene: Phaser.Scene,
  textureKey: string,
  opts: RegisterOptions = {},
): string[] {
  const data = scene.cache.json.get(textureKey) as AsepriteSheetJson | undefined;
  if (!data?.meta || !data.frames) {
    throw new Error(`Data Aseprite tidak ditemukan untuk "${textureKey}"`);
  }
  const loopTags = opts.loopTags ?? DEFAULT_LOOP_TAGS;
  const created: string[] = [];

  for (const tag of data.meta.frameTags ?? []) {
    const key = animKey(textureKey, tag.name);
    if (scene.anims.exists(key)) {
      created.push(key);
      continue;
    }
    let frames: Phaser.Types.Animations.AnimationFrame[] = [];
    let total = 0;
    for (let i = tag.from; i <= tag.to; i++) {
      const f = data.frames[String(i)];
      if (!f) throw new Error(`Frame "${i}" hilang pada tag "${tag.name}" (${textureKey})`);
      const duration = f.duration ?? 100;
      frames.push({ key: textureKey, frame: String(i), duration });
      total += duration;
    }
    if (tag.direction === 'reverse') frames = frames.reverse();

    const anim = scene.anims.create({
      key,
      frames,
      duration: total,
      yoyo: tag.direction === 'pingpong',
      repeat: loopTags.includes(tag.name) ? -1 : 0,
    });
    if (anim) created.push(key);
  }
  return created;
}
