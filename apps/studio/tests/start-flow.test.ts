import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { findLinkPlugins, findStartScreen, isLinkVisit } from '../src/app/start-flow';

test('an address that names something to open is a visit by a link', () => {
  expect(isLinkVisit('?id=rain-song')).toBe(true);
  expect(isLinkVisit('?pseudo-languages')).toBe(false);
  expect(isLinkVisit('')).toBe(false);
});

test('a first visit by a link opens at what it names; the intro waits for the next plain visit', () => {
  expect(findStartScreen({}, true)).toBe('none');
  expect(findStartScreen({}, false)).toBe('intro');
});

test.each([
  ['?id=rain-song', ['planet']],
  ['?REPO=rain-song&run=true', ['planet']],
  ['?room=k3v9k3v9k3v9k3v9', ['rooms']],
  ['?id=', []],
  ['?id=%20', []],
  ['', []],
])('a visit to %s turns on %j', (search, names) => {
  const plugins = catalog.map((entry) => entry.info);

  expect(findLinkPlugins(plugins, search)).toEqual(names);
});
