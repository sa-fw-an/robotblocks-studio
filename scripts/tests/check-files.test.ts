import { expect, test } from 'vitest';
import {
  findBadName,
  findBrokenLinks,
  findLongReadme,
  findMissingPluginReadmes,
  findNotesReference,
  findOldAppName,
  mayNameOldApp,
} from '../check-files.ts';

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

const REPO_FILES = new Set(['AGENTS.md', 'handbook/README.md', 'handbook/words.md']);

test('a link to a file in the repo is fine, from any folder', () => {
  expect(findBrokenLinks('handbook/README.md', '[words](words.md)', REPO_FILES)).toEqual([]);
  expect(findBrokenLinks('handbook/README.md', '[rules](../AGENTS.md)', REPO_FILES)).toEqual([]);
});

test('a link to a file that is not in the repo is caught', () => {
  expect(findBrokenLinks('handbook/README.md', '[gone](gone.md)', REPO_FILES)).toEqual(['gone.md']);
});

test('a link to a heading checks only its file', () => {
  expect(findBrokenLinks('AGENTS.md', '[w](handbook/words.md#blocks)', REPO_FILES)).toEqual([]);
});

test('web and mail links are not checked', () => {
  expect(
    findBrokenLinks('AGENTS.md', '[site](https://example.com) [me](mailto:a@b.c)', REPO_FILES),
  ).toEqual([]);
});

test('a plugin folder without a README is caught', () => {
  const repoFiles = new Set([
    'plugins/logic/plugin.ts',
    'plugins/logic/README.md',
    'plugins/wiggle/plugin.ts',
  ]);

  expect(findMissingPluginReadmes(repoFiles)).toEqual(['plugins/wiggle/README.md']);
});

// Written with an escape, so this file doesn't trip the check it tests.
const SECTION_SIGN = '\u00A7';

test('a comment that says its reason in words is fine', () => {
  expect(
    findNotesReference('// Use the raw audio time, so notes stay on the beat.'),
  ).toBeUndefined();
});

test('a pointer to a section of the design notes is caught', () => {
  expect(findNotesReference(`// Use the raw audio time (07 ${SECTION_SIGN}3.1).`)).toContain(
    'plain words',
  );
});
