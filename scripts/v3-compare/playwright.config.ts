import { defineConfig, devices } from '@playwright/test';
import { MBV3_FOLDER, OURS_PORT, V3_PORT } from './settings.ts';

// The v3 comparison: a manual dev tool, run on its own, never with the app's tests.
export default defineConfig({
  testDir: '.',
  testMatch: ['compare.run.ts', 'examples.run.ts'],
  workers: 1,
  retries: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    // The recorder is an audio worklet loaded from a blob, which the app's page rules would block.
    bypassCSP: true,
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: [
    {
      command: `node scripts/serve-built.ts ${MBV3_FOLDER} ${String(V3_PORT)}`,
      port: V3_PORT,
      reuseExistingServer: true,
      cwd: '../..',
    },
    {
      command: `node scripts/serve-built.ts apps/studio/dist ${String(OURS_PORT)}`,
      port: OURS_PORT,
      reuseExistingServer: true,
      cwd: '../..',
    },
  ],
});
