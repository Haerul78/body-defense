import { defineConfig, devices } from '@playwright/test';

/** Konfigurasi bot playtest (terpisah dari e2e; lama, untuk sinyal kesulitan). */
export default defineConfig({
  testDir: 'tests/playtest',
  testMatch: '*.playtest.ts',
  timeout: 360_000,
  workers: 3,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5173' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
