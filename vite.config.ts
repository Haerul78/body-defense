import { readFileSync, rmSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Teks lisensi pustaka yang ikut terbungkus dalam JavaScript (bundel minify membuang komentarnya,
 * padahal MIT dan Apache-2.0 meminta teksnya disertakan). Lisensi font ada di assets/fonts.
 */
const thirdPartyLicenses: Plugin = {
  name: 'bd-third-party-licenses',
  apply: 'build',
  generateBundle(): void {
    const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
    const section = (title: string, body: string): string =>
      `${'='.repeat(72)}\n${title}\n${'='.repeat(72)}\n\n${body.trim()}\n`;
    this.emitFile({
      type: 'asset',
      fileName: 'THIRD-PARTY-LICENSES.txt',
      source: [
        section('Phaser (MIT)', read('./node_modules/phaser/LICENSE.md')),
        section('idb-keyval (Apache-2.0)', read('./node_modules/idb-keyval/LICENCE')),
        section('Apache License 2.0', read('./tools/marketing/apache-2.0.txt')),
        section('Kredit asset', read('./CREDITS.md')),
      ].join('\n'),
    });
  },
};

/** Bahan uji pipeline (public/assets/spike) hanya dipakai di server dev; tidak ikut dirilis. */
const dropDevAssets = {
  name: 'bd-drop-dev-assets',
  apply: 'build' as const,
  closeBundle(): void {
    rmSync(new URL('./dist/assets/spike', import.meta.url), { recursive: true, force: true });
  },
};

export default defineConfig({
  base: './',
  plugins: [dropDevAssets, thirdPartyLicenses],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    // Phaser ±1,3 MB minified; peringatan ukuran chunk dinaikkan agar tidak bising.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
