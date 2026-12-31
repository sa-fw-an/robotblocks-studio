import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { findLinkPlugins, findStartScreen, isLinkVisit } from '../src/app/start-flow';

test('an address that names something to open is a visit by a link', () => {
  expect(isLinkVisit('?id=rain-song')).toBe(true);
  expect(isLinkVisit('?pseudo-languages')).toBe(false);
  expect(isLinkVisit('')).toBe(false);
});

test('the intro shows first, then the picker, each once, and a visit by a link shows neither', () => {
  expect(findStartScreen({}, true)).toBe('none');
  expect(findStartScreen({}, false)).toBe('intro');
  expect(findStartScreen({ 'app.introSeen': true }, false)).toBe('picker');
  expect(findStartScreen({ 'app.introSeen': true, preset: 'art' }, false)).toBe('none');
});

test('a visit by a link turns on the plugin that opens what it names', () => {
  const plugins = catalog.map((entry) => entry.info);
  const turnedOn = (search: string) => findLinkPlugins(plugins, search);

  expect(turnedOn('?id=rain-song')).toEqual(['planet']);
  expect(turnedOn('?REPO=rain-song&run=true')).toEqual(['planet']);
  expect(turnedOn('?room=k3v9k3v9k3v9k3v9')).toEqual(['rooms']);
  expect(turnedOn('?id=%20')).toEqual([]);
  expect(turnedOn('')).toEqual([]);
});
