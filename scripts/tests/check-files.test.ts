import { expect, test } from 'vitest';
import { findBadName, findLongReadme } from '../check-files.ts';

test('a file named after what it does is fine', () => {
  expect(findBadName('base/engine/load-order.ts')).toBeUndefined();
});

test('a utils file is caught', () => {
  expect(findBadName('base/engine/utils.ts')).toContain('grab-bag');
});

test('a grab-bag word inside a longer name is caught', () => {
  expect(findBadName('plugins/music/note-helpers.ts')).toContain('grab-bag');
});

test('a grab-bag folder is caught', () => {
  expect(findBadName('plugins/music/common/fraction.ts')).toContain('grab-bag');
});

test('a short README is fine', () => {
  expect(findLongReadme('# Music\n\nPlays notes.\n')).toBeUndefined();
});

test('a README over 150 lines is caught', () => {
  expect(findLongReadme('line\n'.repeat(200))).toContain('200');
});
