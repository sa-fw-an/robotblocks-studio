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

test('a grab-bag name is caught, as a file, inside a longer name or as a folder', () => {
  expect(findBadName('base/engine/load-order.ts')).toBeUndefined();
  expect(findBadName('base/engine/utils.ts')).toContain('grab-bag');
  expect(findBadName('plugins/music/note-helpers.ts')).toContain('grab-bag');
  expect(findBadName('plugins/music/common/fraction.ts')).toContain('grab-bag');
});

test('a README over 150 lines is caught', () => {
  expect(findLongReadme('line\n'.repeat(200))).toContain('200');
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

test.each([
  ['handbook/README.md', '[words](words.md)', []],
  ['handbook/README.md', '[rules](../AGENTS.md)', []],
  ['handbook/README.md', '[gone](gone.md)', ['gone.md']],
  ['AGENTS.md', '[w](handbook/words.md#blocks)', []],
  ['AGENTS.md', '[site](https://example.com) [me](mailto:a@b.c)', []],
])('in %s the text %s has these broken links: %j', (path, text, broken) => {
  expect(findBrokenLinks(path, text, REPO_FILES)).toEqual(broken);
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

test('a pointer to a numbered section of notes is caught, and a reason in words is fine', () => {
  expect(findNotesReference(`// Use the raw audio time (07 ${SECTION_SIGN}3.1).`)).toContain(
    'plain words',
  );
  expect(findNotesReference('// Use the raw audio time, so it stays in time.')).toBeUndefined();
});
