import { rmSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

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
  plugins: [dropDevAssets],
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
