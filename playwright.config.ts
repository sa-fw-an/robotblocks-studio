import { defineConfig } from '@playwright/test';

const PREVIEW_PORT = 4173;

export default defineConfig({
  testDir: 'apps/studio/e2e',
  use: { baseURL: `http://localhost:${PREVIEW_PORT}` },
  webServer: {
    command: `pnpm --filter @rbs/studio preview --port ${PREVIEW_PORT} --strictPort`,
    port: PREVIEW_PORT,
    reuseExistingServer: !process.env.CI,
  },
});
