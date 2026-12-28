import { defineConfig } from '@playwright/test';
// BROWSER=firefox or webkit runs the same tests elsewhere; the default is Chromium with a real GPU.
const browser = (process.env.BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit';
const gpu = process.env.CI ? [] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 1, retries: 0, reporter: process.env.CI ? 'list' : 'line',
  use: { baseURL: 'http://localhost:4390/website/', screenshot: process.env.CI ? 'on' : 'off', browserName: browser, ...(browser === 'chromium' ? { channel: 'chromium', launchOptions: { args: gpu } } : {}) },
  webServer: { command: 'npm run preview', url: 'http://localhost:4390/website/', reuseExistingServer: true },
});
