// QC asset sprite (addendum A.4, gerbang Q1–Q15). Tidak pernah mengubah asset.
// Pemakaian: node tools/qc/asset-qc.ts <id> [id ...]   |   --all
// Hasil: tabel di konsol + art-source/sprites/<id>/preview/qc.json + status di docs/assets/status.json.
// Exit 1 bila ada ERROR.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hexToRgb, loadPalette, Raster } from '../lib/raster.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

interface AnimSpec {
  tag: string;
  frames: number;
  durationsMs: number[];
  loop: boolean;
}
interface Spec {
  id: string;
  category: string;
  frameSize: number;
  hitboxRadius: number;
  palette: string[];
  maxColors: number;
  budgetKB: number;
  source: string;
  outline: string;
  animations: AnimSpec[];
  /** Gerbang yang tidak relevan untuk asset ini (mis. 'Q12' untuk cincin tanpa hitbox), dengan alasan di `skipReason`. */
  skip?: string[];
  skipReason?: string;
}
interface SheetJson {
  frames: Record<
    string,
    { frame: { x: number; y: number; w: number; h: number }; duration: number }
  >;
  meta: { frameTags: { name: string; from: number; to: number }[] };
}

type Level = 'ERROR' | 'WARN' | 'OK' | 'SKIP';
interface Check {
  gate: string;
  name: string;
  level: Level;
  detail: string;
}

const ORGAN_BG = '45293f'; // warna dasar lantai World 1 (tileset tiles_world1_vessel)

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function frameRaster(sheet: Raster, f: { x: number; y: number; w: number; h: number }): Raster {
  const r = new Raster(f.w, f.h);
  for (let y = 0; y < f.h; y++) {
    for (let x = 0; x < f.w; x++) {
      const h = sheet.hex(f.x + x, f.y + y);
      if (h) r.set(x, y, h);
    }
  }
  return r;
}

function centroid(r: Raster): { x: number; y: number; n: number } {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.opaque(x, y)) {
        sx += x;
        sy += y;
        n++;
      }
    }
  }
  return n ? { x: sx / n, y: sy / n, n } : { x: r.width / 2, y: r.height / 2, n: 0 };
}

function diffCount(a: Raster, b: Raster): number {
  let d = 0;
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++) if (a.hex(x, y) !== b.hex(x, y)) d++;
  return d;
}

function qcAsset(id: string): { checks: Check[]; hash: string } {
  const spec = JSON.parse(
    readFileSync(join(root, 'docs', 'assets', 'specs', `${id}.json`), 'utf8'),
  ) as Spec;
  const pngPath = join(root, spec.source);
  const jsonPath = pngPath.replace(/\.png$/, '.json');
  const checks: Check[] = [];
  const skipped = (gate: string): boolean =>
    (spec.skip ?? []).some((g) => gate === g || gate.startsWith(g));
  const add = (gate: string, name: string, ok: boolean, failLevel: Level, detail: string): void => {
    if (skipped(gate)) {
      checks.push({
        gate,
        name,
        level: 'SKIP',
        detail: spec.skipReason ?? 'dikecualikan spesifikasi',
      });
      return;
    }
    checks.push({ gate, name, level: ok ? 'OK' : failLevel, detail });
  };

  const sheet = Raster.read(pngPath);
  const json = JSON.parse(readFileSync(jsonPath, 'utf8')) as SheetJson;
  const keys = Object.keys(json.frames);
  const S = spec.frameSize;
  const frames = keys.map((k) => frameRaster(sheet, json.frames[k]!.frame));
  const palette = new Set(loadPalette());

  // Q1 ukuran
  const badSize = keys.filter(
    (k) => json.frames[k]!.frame.w !== S || json.frames[k]!.frame.h !== S,
  );
  add(
    'Q1',
    'Ukuran frame',
    badSize.length === 0 && sheet.width <= 2048 && sheet.height <= 2048,
    'ERROR',
    badSize.length
      ? `frame ${badSize.join(',')} bukan ${S}x${S}`
      : `${keys.length} frame ${S}x${S}, sheet ${sheet.width}x${sheet.height}`,
  );

  // Q2 alpha biner
  let semi = 0;
  for (let i = 3; i < sheet.data.length; i += 4)
    if (sheet.data[i] !== 0 && sheet.data[i] !== 255) semi++;
  add('Q2', 'Transparansi biner', semi === 0, 'ERROR', `${semi} piksel semi-transparan`);

  // Q3 piksel liar (komponen terpisah kecil di luar tubuh) — hanya untuk frame non-death
  const tagOf = (i: number): string =>
    json.meta.frameTags.find((t) => i >= t.from && i <= t.to)?.name ?? '?';
  let stray = 0;
  frames.forEach((f, i) => {
    if (tagOf(i) === 'death') return;
    const seen = new Uint8Array(f.width * f.height);
    const sizes: number[] = [];
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        if (!f.opaque(x, y) || seen[y * f.width + x]) continue;
        let size = 0;
        const stack = [[x, y]];
        seen[y * f.width + x] = 1;
        while (stack.length) {
          const [cx, cy] = stack.pop()!;
          size++;
          for (const [nx, ny] of [
            [cx! + 1, cy!],
            [cx! - 1, cy!],
            [cx!, cy! + 1],
            [cx!, cy! - 1],
          ] as const) {
            if (f.opaque(nx, ny) && !seen[ny * f.width + nx]) {
              seen[ny * f.width + nx] = 1;
              stack.push([nx, ny]);
            }
          }
        }
        sizes.push(size);
      }
    }
    sizes.sort((a, b) => b - a);
    stray += sizes.slice(1).filter((s) => s <= 2).length;
  });
  add(
    'Q3',
    'Piksel liar',
    stray === 0,
    'WARN',
    `${stray} komponen <=2 px terpisah (di luar animasi death)`,
  );

  // Q4 grid piksel (bukan "pixel palsu" 2x2)
  let allBlocks = true;
  for (let y = 0; y + 1 < sheet.height && allBlocks; y += 2) {
    for (let x = 0; x + 1 < sheet.width; x += 2) {
      const h = sheet.hex(x, y);
      if (sheet.hex(x + 1, y) !== h || sheet.hex(x, y + 1) !== h || sheet.hex(x + 1, y + 1) !== h) {
        allBlocks = false;
        break;
      }
    }
  }
  add(
    'Q4',
    'Grid piksel 1:1',
    !allBlocks,
    'ERROR',
    allBlocks ? 'gambar tersusun blok 2x2 (skala palsu)' : 'skala 1',
  );

  // Q5 palet
  const used = new Set<string>();
  for (let y = 0; y < sheet.height; y++)
    for (let x = 0; x < sheet.width; x++) {
      const h = sheet.hex(x, y);
      if (h) used.add(h);
    }
  const offPalette = [...used].filter((c) => !palette.has(c));
  const offSpec = [...used].filter((c) => !spec.palette.includes(c));
  add(
    'Q5',
    'Palet Resurrect 64',
    offPalette.length === 0 && used.size <= spec.maxColors,
    'ERROR',
    `${used.size} warna (maks ${spec.maxColors})${offPalette.length ? `, di luar R64: ${offPalette.join(' ')}` : ''}`,
  );
  add(
    'Q5b',
    'Subset palet faksi',
    offSpec.length === 0,
    'WARN',
    offSpec.length ? `di luar spesifikasi: ${offSpec.join(' ')}` : 'sesuai',
  );

  // Q6 outline
  let edge = 0;
  let edgeOutline = 0;
  frames.forEach((f) => {
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        if (!f.opaque(x, y)) continue;
        if (
          !f.opaque(x + 1, y) ||
          !f.opaque(x - 1, y) ||
          !f.opaque(x, y + 1) ||
          !f.opaque(x, y - 1)
        ) {
          edge++;
          if (f.hex(x, y) === spec.outline) edgeOutline++;
        }
      }
    }
  });
  const outlinePct = edge ? (edgeOutline / edge) * 100 : 100;
  add(
    'Q6',
    'Outline 1 px',
    outlinePct >= 95,
    'WARN',
    `${outlinePct.toFixed(1)}% piksel tepi memakai warna outline`,
  );

  // Q7 margin
  const touching = frames.filter((f) => {
    for (let i = 0; i < f.width; i++) {
      if (f.opaque(i, 0) || f.opaque(i, f.height - 1) || f.opaque(0, i) || f.opaque(f.width - 1, i))
        return true;
    }
    return false;
  }).length;
  add('Q7', 'Margin >= 1 px', touching === 0, 'WARN', `${touching} frame menyentuh tepi`);

  // Q10 tag & timing
  const tagNames = json.meta.frameTags.map((t) => t.name);
  const specNames = spec.animations.map((a) => a.tag);
  const tagProblems: string[] = [];
  if (JSON.stringify(tagNames) !== JSON.stringify(specNames))
    tagProblems.push(`tag [${tagNames}] != spec [${specNames}]`);
  for (const a of spec.animations) {
    const t = json.meta.frameTags.find((x) => x.name === a.tag);
    if (!t) continue;
    const durs = Array.from(
      { length: t.to - t.from + 1 },
      (_, i) => json.frames[String(t.from + i)]!.duration,
    );
    if (durs.length !== a.frames)
      tagProblems.push(`${a.tag}: ${durs.length} frame, spec ${a.frames}`);
    else if (JSON.stringify(durs) !== JSON.stringify(a.durationsMs))
      tagProblems.push(`${a.tag}: durasi [${durs}] != [${a.durationsMs}]`);
  }
  add(
    'Q10',
    'Tag & timing',
    tagProblems.length === 0,
    'ERROR',
    tagProblems.join('; ') || `${tagNames.length} tag sesuai spesifikasi`,
  );

  const framesOf = (tag: string): Raster[] => {
    const t = json.meta.frameTags.find((x) => x.name === tag);
    return t ? frames.slice(t.from, t.to + 1) : [];
  };
  // Referensi: idle[0]; asset tanpa tag idle (peluru, efek) memakai tag pertama.
  const firstTag = json.meta.frameTags[0]?.name ?? 'idle';
  const idle = framesOf('idle').length ? framesOf('idle') : framesOf(firstTag);
  const ref = idle[0];

  // Q8 pivot & jitter
  if (ref) {
    const c0 = centroid(ref);
    const jitter = (list: Raster[]) =>
      Math.max(
        ...list.map((f) => {
          const c = centroid(f);
          return Math.hypot(c.x - c0.x, c.y - c0.y);
        }),
      );
    const jIdle = jitter(idle);
    const jMove = jitter(framesOf('move'));
    const off = Math.hypot(c0.x - (S - 1) / 2, c0.y - (S - 1) / 2);
    add(
      'Q8',
      'Pivot & jitter idle',
      jIdle <= 1 && off <= 1.5,
      'ERROR',
      `jitter idle ${jIdle.toFixed(2)} px, pusat massa ${off.toFixed(2)} px dari tengah`,
    );
    add('Q8b', 'Jitter move', jMove <= 2, 'WARN', `jitter move ${jMove.toFixed(2)} px`);

    // Q9 konsistensi siluet
    const area = (f: Raster) => centroid(f).n;
    const a0 = area(ref);
    const devs = ['idle', 'move', 'hit'].flatMap((t) =>
      framesOf(t).map((f) => Math.abs(area(f) - a0) / a0),
    );
    const maxDev = Math.max(...devs) * 100;
    add(
      'Q9',
      'Konsistensi siluet',
      maxDev <= 15,
      'WARN',
      `deviasi luas maks ${maxDev.toFixed(1)}% vs idle[0]`,
    );

    // Q12 hitbox
    let inCircle = 0;
    let covered = 0;
    const cx = S / 2;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cx) ** 2 <= spec.hitboxRadius ** 2) {
          inCircle++;
          if (ref.opaque(x, y)) covered++;
        }
      }
    }
    const cov = (covered / inCircle) * 100;
    add(
      'Q12',
      'Hitbox tertutup tubuh',
      cov >= 80,
      'WARN',
      `${cov.toFixed(0)}% lingkaran hitbox r=${spec.hitboxRadius} tertutup sprite`,
    );

    // Q13 kontras terhadap latar organ: warna isi; bila sprite hanya memakai warna outline
    // (mis. cincin telegraf) maka warna itulah yang diukur.
    let lum = 0;
    let n = 0;
    for (const includeOutline of [false, true]) {
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const h = ref.hex(x, y);
          if (h && (includeOutline || h !== spec.outline)) {
            lum += luminance(h);
            n++;
          }
        }
      }
      if (n > 0) break;
    }
    const body = n ? lum / n : 0;
    const bg = luminance(ORGAN_BG);
    const ratio = (Math.max(body, bg) + 0.05) / (Math.min(body, bg) + 0.05);
    add('Q13', 'Kontras vs lantai World 1', ratio >= 3, 'WARN', `rasio ${ratio.toFixed(2)}:1`);
  } else {
    add('Q8', 'Pivot & jitter idle', false, 'ERROR', 'tag idle tidak ada');
  }

  // Q11 loop mulus
  for (const a of spec.animations.filter((x) => x.loop)) {
    const list = framesOf(a.tag);
    if (list.length < 2) continue;
    const steps = list.slice(1).map((f, i) => diffCount(list[i]!, f));
    const avg = steps.reduce((s, v) => s + v, 0) / steps.length || 1;
    const seam = diffCount(list[list.length - 1]!, list[0]!);
    add(
      'Q11',
      `Loop mulus (${a.tag})`,
      seam <= avg * 1.5,
      'WARN',
      `beda frame akhir->awal ${seam} px, rata-rata langkah ${avg.toFixed(1)} px`,
    );
  }

  // Q14 nama & ukuran file
  const kb = statSync(pngPath).size / 1024;
  add(
    'Q14',
    'Nama & ukuran file',
    /^[a-z0-9_]+$/.test(spec.id) && kb <= spec.budgetKB,
    'ERROR',
    `${kb.toFixed(1)} KB (budget ${spec.budgetKB} KB)`,
  );

  // Q15 ledger
  const ledger = JSON.parse(readFileSync(join(root, 'docs', 'assets', 'ledger.json'), 'utf8')) as {
    assets: { id: string }[];
  };
  add(
    'Q15',
    'Tercatat di ledger lisensi',
    ledger.assets.some((a) => a.id === spec.id),
    'ERROR',
    'docs/assets/ledger.json',
  );

  const hash = createHash('sha256')
    .update(readFileSync(pngPath))
    .update(readFileSync(jsonPath))
    .digest('hex')
    .slice(0, 16);
  return { checks, hash };
}

const args = process.argv.slice(2);
const ids = args.includes('--all')
  ? readdirSync(join(root, 'docs', 'assets', 'specs')).map((f) => f.replace(/\.json$/, ''))
  : args;
if (ids.length === 0) {
  console.error('Pemakaian: node tools/qc/asset-qc.ts <id> [id ...] | --all');
  process.exit(2);
}

const statusPath = join(root, 'docs', 'assets', 'status.json');
const status = existsSync(statusPath)
  ? (JSON.parse(readFileSync(statusPath, 'utf8')) as {
      assets: Record<string, Record<string, unknown>>;
    })
  : { assets: {} };
let anyError = false;
for (const id of ids) {
  const { checks, hash } = qcAsset(id);
  const errors = checks.filter((c) => c.level === 'ERROR').length;
  const warns = checks.filter((c) => c.level === 'WARN').length;
  anyError ||= errors > 0;
  console.log(`\n== ${id}  (${errors} ERROR, ${warns} WARN)`);
  for (const c of checks)
    console.log(`${c.level.padEnd(5)} ${c.gate.padEnd(4)} ${c.name.padEnd(32)} ${c.detail}`);
  writeFileSync(
    join(root, 'art-source', 'sprites', id, 'preview', 'qc.json'),
    JSON.stringify({ id, hash, checks }, null, 2) + '\n',
  );

  const prev = status.assets[id] ?? {};
  const wasApproved = prev.status === 'approved' || prev.status === 'integrated';
  const approvedSameHash = wasApproved && prev.hash === hash;
  status.assets[id] = approvedSameHash
    ? { ...prev, qcAt: new Date().toISOString() }
    : {
        status: errors ? 'edited' : 'validated',
        hash,
        qcAt: new Date().toISOString(),
        errors,
        warnings: warns,
      };
  if (wasApproved && !approvedSameHash) {
    console.log(
      `  ! asset berubah sejak disetujui -> status kembali ke ${errors ? 'edited' : 'validated'}`,
    );
  }
}
writeFileSync(statusPath, JSON.stringify(status, null, 2) + '\n');
process.exit(anyError ? 1 : 0);
