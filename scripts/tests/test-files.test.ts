import { matchesGlob } from 'node:path';
import { expect, test } from 'vitest';
import config from '../../vitest.config.ts';

function isTestFile(path: string): boolean {
  const patterns = config.test?.include ?? [];
  return patterns.some((pattern) => matchesGlob(path, pattern));
}

test('a .ts test file runs', () => {
  expect(isTestFile('base/kernel/src/load.test.ts')).toBe(true);
});

test('a .tsx test file runs', () => {
  expect(isTestFile('base/app/src/workspace.test.tsx')).toBe(true);
});
