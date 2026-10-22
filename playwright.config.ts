import { defineConfig, devices } from '@playwright/test';

const PREVIEW_PORT = 4173;
const STATIC_PORT = 4174; // the plain static server for the subfolder checks (10 §4)

export default defineConfig({
  testDir: 'apps/studio/e2e',
  use: { baseURL: `http://localhost:${PREVIEW_PORT}` },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Safari's audio quirks come back as sound grows, so the sound check runs in WebKit too (12 §7).
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: /sound-check/ },
  ],
  webServer: [
    {
      command: `pnpm --filter @rbs/studio preview --port ${PREVIEW_PORT} --strictPort`,
      port: PREVIEW_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `node scripts/serve-built.ts apps/studio/dist ${STATIC_PORT}`,
      port: STATIC_PORT,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
