import { matchesGlob } from 'node:path';
import { expect, test } from 'vitest';
import { TEST_FILES } from '../../vitest.config.ts';

test.each(['base/kernel/src/load.test.ts', 'base/app/src/workspace.test.tsx'])(
  'the test file %s runs',
  (path) => {
    expect(matchesGlob(path, TEST_FILES)).toBe(true);
  },
);
