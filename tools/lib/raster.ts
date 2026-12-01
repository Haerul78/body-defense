/**
 * Raster RGBA kecil untuk generator sprite & QC (tanpa canvas/DOM).
 * Alpha selalu biner (0/255) — sesuai aturan QC Q2.
 */
import { readFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export const rgbToHex = (r: number, g: number, b: number): string =>
  [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Palet master Resurrect 64 (Kerrie Lake, Lospec) — `art-source/palette/resurrect-64.json`. */
export function loadPalette(): string[] {
  const p = JSON.parse(
    readFileSync(join(root, 'art-source', 'palette', 'resurrect-64.json'), 'utf8'),
  ) as {
    colors: string[];
  };
  return p.colors.map((c) => c.toLowerCase());
}

export class Raster {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;

  // Tanpa parameter property: skrip tools dijalankan langsung oleh Node (type stripping).
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  static fromPng(png: PNG): Raster {
    const r = new Raster(png.width, png.height);
    r.data.set(png.data);
    return r;
  }

  static read(path: string): Raster {
    return Raster.fromPng(PNG.sync.read(readFileSync(path)));
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  set(x: number, y: number, hex: string): void {
    if (!this.inBounds(x, y)) return;
    const [r, g, b] = hexToRgb(hex);
    const i = (y * this.width + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = 255;
  }

  clear(x: number, y: number): void {
    if (!this.inBounds(x, y)) return;
    this.data.fill(0, (y * this.width + x) * 4, (y * this.width + x) * 4 + 4);
  }

  alpha(x: number, y: number): number {
    if (!this.inBounds(x, y)) return 0;
    return this.data[(y * this.width + x) * 4 + 3]!;
  }

  opaque(x: number, y: number): boolean {
    return this.alpha(x, y) > 0;
  }

  hex(x: number, y: number): string | null {
    if (!this.opaque(x, y)) return null;
    const i = (y * this.width + x) * 4;
    return rgbToHex(this.data[i]!, this.data[i + 1]!, this.data[i + 2]!);
  }

  /** Menyalin raster lain ke posisi (dx, dy); piksel transparan dilewati. */
  blit(src: Raster, dx: number, dy: number, scale = 1): void {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const h = src.hex(x, y);
        if (!h) continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) this.set(dx + x * scale + sx, dy + y * scale + sy, h);
        }
      }
    }
  }

  fill(hex: string): void {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) this.set(x, y, hex);
  }

  /**
   * PNG berpalet 8-bit (indeks 0 = transparan). Jauh lebih kecil daripada RGBA untuk sheet besar.
   * Hanya untuk raster dengan <= 255 warna.
   */
  toIndexedPng(): Buffer {
    const colors: string[] = [];
    const index = new Map<string, number>();
    const stride = this.width + 1;
    const raw = Buffer.alloc(stride * this.height); // byte pertama tiap baris = filter 0
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const h = this.hex(x, y);
        if (!h) continue;
        let i = index.get(h);
        if (i === undefined) {
          colors.push(h);
          i = colors.length;
          index.set(h, i);
        }
        raw[y * stride + 1 + x] = i;
      }
    }
    if (colors.length > 255) throw new Error(`terlalu banyak warna: ${colors.length}`);
    const chunk = (type: string, data: Buffer): Buffer => {
      const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      const out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(data.length, 0);
      body.copy(out, 4);
      out.writeUInt32BE(crc32(body), body.length + 4);
      return out;
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr.set([8, 3, 0, 0, 0], 8);
    const plte = Buffer.from([0, 0, 0, ...colors.flatMap((c) => [...hexToRgb(c)])]);
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('PLTE', plte),
      chunk('tRNS', Buffer.from([0])),
      chunk('IDAT', deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  }

  toPng(): Buffer {
    const png = new PNG({ width: this.width, height: this.height });
    png.data.set(this.data);
    // Kompresi maksimum (zlib 9, filter adaptif) — membantu budget ukuran QC Q14.
    return PNG.sync.write(png, { deflateLevel: 9, filterType: -1 });
  }
}
