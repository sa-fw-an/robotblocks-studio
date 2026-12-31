import { expect, test } from 'vitest';
import { fileForPath } from '../serve-built.ts';

test('the built folder is served at the root and at /a/b/', () => {
  expect(fileForPath('/dist', '/')).toBe('/dist/index.html');
  expect(fileForPath('/dist', '/a/b/')).toBe('/dist/index.html');
  expect(fileForPath('/dist', '/a/b/assets/x.js')).toBe('/dist/assets/x.js');
});

test('a folder address without its last slash still gets the page, like a simple host', () => {
  expect(fileForPath('/dist', '/a/b')).toBe('/dist/index.html');
});

test('a path that climbs out of the built folder, or into a sibling named alike, is refused', () => {
  expect(fileForPath('/dist', '/../secret.txt')).toBeUndefined();
  expect(fileForPath('/dist', '/../dist2/secret.txt')).toBeUndefined();
});
