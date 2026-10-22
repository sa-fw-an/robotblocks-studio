import { expect, test } from 'vitest';
import {
  findNeedsThatAreOff,
  findPluginsThatNeed,
  readPresetFile,
  turnPluginsOff,
  turnPluginsOn,
} from '../src/index';
import { makePlugin } from './test-plugins';

const catalog = [
  makePlugin('speaker'),
  makePlugin('poems', { needs: ['speaker'] }),
  makePlugin('rhymes', { needs: ['poems'] }),
  makePlugin('paint'),
].map((entry) => entry.info);

const preset = readPresetFile(
  JSON.stringify({
    format: 'rbs-preset',
    formatVersion: 1,
    id: 'p',
    name: 'P',
    plugins: ['paint'],
  }),
);

test('turning a plugin on lists its needs that are off, and their needs (03 §11.1)', () => {
  expect(findNeedsThatAreOff(catalog, ['paint'], 'rhymes')).toEqual(['poems', 'speaker']);
  expect(findNeedsThatAreOff(catalog, ['speaker'], 'rhymes')).toEqual(['poems']);
});

test('turning a plugin off lists the plugins that are on and need it (03 §11.1)', () => {
  const on = ['speaker', 'poems', 'rhymes', 'paint'];
  expect(findPluginsThatNeed(catalog, on, 'speaker')).toEqual(['poems', 'rhymes']);
  expect(findPluginsThatNeed(catalog, ['speaker', 'poems'], 'speaker')).toEqual(['poems']);
  expect(findPluginsThatNeed(catalog, on, 'paint')).toEqual([]);
});

test('turning on a plugin the preset lacks adds it to the changes', () => {
  const before = { pluginsOn: [], pluginsOff: ['paint'] };
  const changes = turnPluginsOn(preset, before, ['paint', 'poems']);
  expect(changes).toEqual({ pluginsOn: ['poems'], pluginsOff: [] });
});

test('turning plugins off keeps them in the changes as off', () => {
  const changes = turnPluginsOff({ pluginsOn: ['poems'], pluginsOff: [] }, ['poems', 'paint']);
  expect(changes).toEqual({ pluginsOn: [], pluginsOff: ['poems', 'paint'] });
});
