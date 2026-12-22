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

// A stand-in for a module, or a page with a press half done, would reach the next file in the same process.
function needsOwnProcess(file: string): boolean {
  const code = readFileSync(file, 'utf8');
  return code.includes('vi.mock(') || code.includes('@vitest-environment happy-dom');
}

const ownProcessFiles = globSync(TEST_FILES, { exclude: NOT_UNIT_TESTS }).filter(needsOwnProcess);

export default defineConfig({
  test: {
    // The usual 5 seconds is too short for the slowest tests while the computer is busy, as before a push.
    testTimeout: 20_000,
    exclude: NOT_UNIT_TESTS,
    projects: [
      // Sharing a process saves starting a new one for each file.
      {
        test: {
          name: 'shared',
          isolate: false,
          include: [TEST_FILES],
          exclude: ownProcessFiles,
        },
      },
      { test: { name: 'own process', include: ownProcessFiles } },
    ],
  },
});
