import { defineConfig, devices } from '@playwright/test';

const PREVIEW_PORT = 4173;
const STATIC_PORT = 4174; // the plain static server for the subfolder checks
// Touch tests run only on the phone, with real touches.
const TOUCH_TESTS = /touch-[a-z-]+\.test/;

export default defineConfig({
  testDir: 'apps/studio/e2e',
  // Each test opens its own page, so the tests inside one file can run side by side on separate workers too.
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PREVIEW_PORT}` },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: TOUCH_TESTS },
    // A phone the size of a Galaxy S25 Ultra; its browsers, Chrome and Samsung Internet, are Chromium.
    {
      name: 'android-touch',
      use: { ...devices['Pixel 7'], viewport: { width: 412, height: 891 }, deviceScaleFactor: 3.5 },
      testMatch: TOUCH_TESTS,
    },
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
