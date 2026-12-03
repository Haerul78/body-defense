import { existsSync } from 'node:fs';
import { defineConfig, devices, type Project } from '@playwright/test';

/**
 * Uji kandidat rilis: build produksi disajikan `vite preview`, di Chromium bawaan Playwright serta
 * Chrome dan Edge yang terpasang di mesin (bila ada). Tidak mengunduh browser apa pun.
 */
const installed = (channel: 'chrome' | 'msedge', paths: string[]): Project[] =>
  paths.some((p) => existsSync(p))
    ? [{ name: channel, use: { ...devices['Desktop Chrome'], channel } }]
    : [];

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
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    // Selalu membangun ulang: server lama bisa menyajikan build usang.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
