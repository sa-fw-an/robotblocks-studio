import { matchesGlob } from 'node:path';
import { expect, test } from 'vitest';
import { TEST_FILES } from '../../vitest.config.ts';

function isTestFile(path: string): boolean {
  return matchesGlob(path, TEST_FILES);
}

test('a .ts test file runs', () => {
  expect(isTestFile('base/kernel/src/load.test.ts')).toBe(true);
});

test('a .tsx test file runs', () => {
  expect(isTestFile('base/app/src/workspace.test.tsx')).toBe(true);
});
