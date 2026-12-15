import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { base64ToBytes, bytesToBase64 } from '../base64';
import { splitTags } from '../planet-actions';
import { readHistory, readSaveFile, readSharedPage } from '../planet-answers';
import { readMemory } from '../planet-memory';

const PROJECT = { id: 'a1', title: 'Song', description: 'Short', tags: ['loop'], remixes: 2 };
// What a project reads as when the server leaves out the fields it has had since saved versions.
const READ_DEFAULTS = { created: '', updated: '', versions: 1, remixedFromTitle: null };

test('bytes go to base64 and back unchanged', () => {
  const bytes = new Uint8Array([0, 80, 75, 255, 3]);

  expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
});

test('tags are split by spaces or commas, each once', () => {
  expect(splitTags(' drums, loop  drums ')).toEqual(['drums', 'loop']);
});

test('a page from the server keeps its projects and leaves out what is not one', () => {
  const page = readSharedPage({ projects: [PROJECT, { title: 'no id' }], hasMore: true });

  expect(page).toEqual({
    projects: [{ ...PROJECT, ...READ_DEFAULTS, thumbnail: null }],
    hasMore: true,
  });
});

test('a thumbnail that is not a PNG data URL is never used as a picture address', () => {
  const page = readSharedPage({
    projects: [{ ...PROJECT, thumbnail: 'https://other.test/a.png' }],
  });

  expect(page?.projects[0]?.thumbnail).toBeNull();
});

test('an answer that is not a page is not read as one', () => {
  expect(readSharedPage({ projects: 'none' })).toBeUndefined();
});

test('a save file must be base64', () => {
  expect(readSaveFile({ file: 'UEsDBA==' })).toBe('UEsDBA==');
  expect(readSaveFile({ file: '<script>' })).toBeUndefined();
});

test('what this browser kept is read back, leaving out broken entries', () => {
  const saved: PlainValue = {
    mine: [{ id: 'a1', title: 'Song', ownerKey: 'k', project: 'p1' }, { id: 'a2' }],
    remixOf: { project: 'p1', sharedId: 'a9', title: 'Theirs', version: 3 },
  };

  expect(readMemory(saved)).toEqual({
    mine: [{ id: 'a1', title: 'Song', ownerKey: 'k', project: 'p1' }],
    remixOf: { project: 'p1', sharedId: 'a9', title: 'Theirs', version: 3 },
  });
});

test('what was kept before saved versions reads with no tracked project and no remix version', () => {
  const saved: PlainValue = {
    mine: [{ id: 'a1', title: 'Song', ownerKey: 'k' }],
    remixOf: { project: 'p1', sharedId: 'a9', title: 'Theirs' },
  };

  expect(readMemory(saved)).toEqual({
    mine: [{ id: 'a1', title: 'Song', ownerKey: 'k', project: null }],
    remixOf: { project: 'p1', sharedId: 'a9', title: 'Theirs', version: null },
  });
});

test('a history keeps its versions and leaves out what is not one', () => {
  const history = readHistory({
    project: PROJECT,
    versions: [{ number: 2, message: 'Loop', created: 'now' }, { message: 'no number' }],
  });

  expect(history?.versions).toEqual([{ number: 2, message: 'Loop', created: 'now' }]);
});

test('nothing kept yet gives no projects and no remix', () => {
  expect(readMemory(undefined)).toEqual({ mine: [], remixOf: null });
});
