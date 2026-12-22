import { defineConfig } from 'vitest/config';

// Before a push, git names this repo in these. Left in, a test's own git commands would commit here, not in its folder.
delete process.env.GIT_DIR;
delete process.env.GIT_WORK_TREE;
delete process.env.GIT_INDEX_FILE;
delete process.env.GIT_PREFIX;

export default defineConfig({
  test: {
    // The usual 5 seconds is too short for the slowest tests while the computer is busy, as before a push.
    testTimeout: 20_000,
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/e2e/**',
      '.claude/**',
      'Context/**',
      'scripts/fixtures/**',
      'scripts/plugin-template/**',
    ],
  },
});
