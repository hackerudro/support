import { defineConfig } from '@playwright/test';

// Tests run against the built site served the way GitHub Pages serves it
// (under /support/). Build first: `npm run build && npm run build:fixture`.
// Uses the installed Google Chrome, so no browser download is needed.
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: {
    channel: 'chrome',
    colorScheme: 'dark',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'config', testMatch: /config.spec.ts/ },
    { name: 'site', testMatch: /site\.spec\.ts/, use: { baseURL: 'http://localhost:4321/support/' } },
    { name: 'fixture', testMatch: /fixture\.spec\.ts/, use: { baseURL: 'http://localhost:4322/support/' } },
    { name: 'screens', testMatch: /screens\.spec\.ts/, use: { baseURL: 'http://localhost:4321/support/' } },
    { name: 'screens-fixture', testMatch: /screens\.spec\.ts/, use: { baseURL: 'http://localhost:4322/support/' } }
  ],
  webServer: [
    { command: 'node scripts/serve.mjs dist 4321', url: 'http://localhost:4321/support/', reuseExistingServer: !process.env.CI },
    { command: 'node scripts/serve.mjs dist-fixture 4322', url: 'http://localhost:4322/support/', reuseExistingServer: !process.env.CI }
  ]
});
