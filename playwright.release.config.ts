import { existsSync } from 'node:fs';
import { defineConfig, devices, firefox, webkit, type Project } from '@playwright/test';

/**
 * Uji kandidat rilis: build produksi disajikan `vite preview`, di Chromium bawaan Playwright serta
 * Chrome, Edge, Firefox, dan WebKit bila sudah ada di mesin. Menjalankan uji ini tidak mengunduh
 * apa pun; Firefox dan WebKit dipasang sekali dengan `npx playwright install firefox webkit`.
 */
const installed = (channel: 'chrome' | 'msedge', paths: string[]): Project[] =>
  paths.some((p) => existsSync(p))
    ? [{ name: channel, use: { ...devices['Desktop Chrome'], channel } }]
    : [];

const bundled = (name: string, executable: string, device: string): Project[] =>
  // Skala layar 1x untuk semua browser: WebKit uji di Windows menggambar lewat CPU, sehingga pada
  // skala 2x bawaan "Desktop Safari" yang terukur adalah penyusun layarnya, bukan game.
  existsSync(executable) ? [{ name, use: { ...devices[device], deviceScaleFactor: 1 } }] : [];

export default defineConfig({
  testDir: 'tests/release',
  timeout: 120_000,
  // Satu browser sekaligus: FPS diukur di sini.
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...installed('chrome', [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      '/Applications/Google Chrome.app',
    ]),
    ...installed('msedge', [
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    ]),
    ...bundled('firefox', firefox.executablePath(), 'Desktop Firefox'),
    // WebKit adalah mesin Safari, tetapi bukan Safari asli (apalagi di Windows).
    ...bundled('webkit', webkit.executablePath(), 'Desktop Safari'),
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    // Selalu membangun ulang: server lama bisa menyajikan build usang.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
