import { expect, test } from 'vitest';
import { findBadName, findLongReadme, findOldAppName, mayNameOldApp } from '../check-files.ts';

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

test('text that states its own rule is fine', () => {
  expect(findOldAppName('// Dots inside dots add up.')).toBeUndefined();
});

test('text naming the old app is caught', () => {
  expect(findOldAppName('// As in v3, dots add up.')).toContain('v3');
  expect(findOldAppName('Made with Music Blocks')).toContain('Music Blocks');
});

test('the words and README of the old-project importer may name the old app, but not its code', () => {
  expect(mayNameOldApp('plugins/import-old-project/text/en.json')).toBe(true);
  expect(mayNameOldApp('plugins/import-old-project/README.md')).toBe(true);
  expect(mayNameOldApp('plugins/import-old-project/tests/files/pi.tb')).toBe(true);
  expect(mayNameOldApp('plugins/import-old-project/read-old-file.ts')).toBe(false);
  expect(mayNameOldApp('plugins/music/text/en.json')).toBe(false);
});
