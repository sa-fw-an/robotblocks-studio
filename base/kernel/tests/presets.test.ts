import { expect, test } from 'vitest';
import {
  choosePlugins,
  findPluginsToOffer,
  isBlockShown,
  readPresetChanges,
  readPresetFile,
} from '../src/index';
import { makePlugin } from './test-plugins';

function presetFile(fields: object): string {
  return JSON.stringify({ format: 'rbs-preset', formatVersion: 1, id: 'p', name: 'P', ...fields });
}

const YEAR_3 = readPresetFile(
  presetFile({
    plugins: ['logic', 'poems'],
    blocks: { logic: { hide: ['breakpoint'] }, poems: { only: ['verse', 'rhyme'] } },
    settings: { poems: { lines: 4 }, app: { blockSize: 'large' } },
  }),
);

test('Presets load from JSON: plugins, block lists and settings', () => {
  expect(YEAR_3.plugins).toEqual(['logic', 'poems']);
  expect(YEAR_3.blocks.poems).toEqual({ only: ['verse', 'rhyme'] });
  expect(YEAR_3.settings.app).toEqual({ blockSize: 'large' });
});

test('a file that is not a preset is refused', () => {
  expect(() => readPresetFile(presetFile({ format: 'rbs-project' }))).toThrow(
    'This is not a rbs-preset file of version 1',
  );
});

test('a plugin with both only and hide uses only', () => {
  const preset = readPresetFile(presetFile({ blocks: { logic: { only: ['if'], hide: ['if'] } } }));
  expect(preset.blocks.logic).toEqual({ only: ['if'] });
});

test('only shows just its blocks, hide shows all but its blocks, other plugins show all', () => {
  expect(isBlockShown(YEAR_3, 'poems.verse')).toBe(true);
  expect(isBlockShown(YEAR_3, 'poems.title')).toBe(false);
  expect(isBlockShown(YEAR_3, 'logic.breakpoint')).toBe(false);
  expect(isBlockShown(YEAR_3, 'logic.repeat')).toBe(true);
  expect(isBlockShown(YEAR_3, 'paint.brush')).toBe(true);
});

test("the user's changes sit on top of the preset's plugins", () => {
  const chosen = choosePlugins(YEAR_3, { pluginsOn: ['paint', 'logic'], pluginsOff: ['poems'] });
  expect(chosen).toEqual(['logic', 'paint']);
});

test('opening a project sorts the plugins it uses that are off', () => {
  const catalog = [makePlugin('logic'), makePlugin('paint')].map((entry) => entry.info);
  const offer = findPluginsToOffer(['logic', 'paint', 'robot'], catalog, ['logic']);
  expect(offer).toEqual({ canTurnOn: ['paint'], notInCatalog: ['robot'] });
});

test("the user's stored changes are read with broken parts left out", () => {
  expect(readPresetChanges({ pluginsOn: ['paint', 3], pluginsOff: 'poems' })).toEqual({
    pluginsOn: ['paint'],
    pluginsOff: [],
  });
  expect(readPresetChanges(undefined)).toEqual({ pluginsOn: [], pluginsOff: [] });
});
