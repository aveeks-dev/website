import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 1, retries: 0, reporter: 'line',
  use: { baseURL: 'http://localhost:4390/website/', channel: 'chromium', launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npm run preview', url: 'http://localhost:4390/website/', reuseExistingServer: true },
});
