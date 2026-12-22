import { globSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Before a push, git names this repo in these. Left in, a test's own git commands would commit here, not in its folder.
delete process.env.GIT_DIR;
delete process.env.GIT_WORK_TREE;
delete process.env.GIT_INDEX_FILE;
delete process.env.GIT_PREFIX;

export const TEST_FILES = '**/*.test.{ts,tsx}';
const NOT_UNIT_TESTS = [
  '**/node_modules/**',
  '**/e2e/**',
  '.claude/**',
  'Context/**',
  'scripts/fixtures/**',
  'scripts/plugin-template/**',
];

// A file that swaps a module for a stand-in needs a process of its own, or files run beside it could get the stand-in too.
const filesWithStandIns = globSync(TEST_FILES, { exclude: NOT_UNIT_TESTS }).filter((file) =>
  readFileSync(file, 'utf8').includes('vi.mock('),
);

export default defineConfig({
  test: {
    // The usual 5 seconds is too short for the slowest tests while the computer is busy, as before a push.
    testTimeout: 20_000,
    exclude: NOT_UNIT_TESTS,
    projects: [
      // Sharing a process saves starting a new one for each of about a thousand files.
      {
        test: {
          name: 'shared',
          isolate: false,
          include: [TEST_FILES],
          exclude: filesWithStandIns,
        },
      },
      { test: { name: 'own process', include: filesWithStandIns } },
    ],
  },
});
