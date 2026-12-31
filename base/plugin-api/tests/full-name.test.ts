import { expect, test } from 'vitest';
import { fullPaletteName, pluginOfName } from '../src/index';

test('the plugin of a full name is the part before the first dot', () => {
  expect(pluginOfName('sea.depth')).toBe('sea');
  expect(pluginOfName('sea.waves.big')).toBe('sea');
});

test('a name with no dot is its own plugin, like a service name', () => {
  expect(pluginOfName('sound')).toBe('sound');
});

test("a block's palette is its own plugin's, unless it names another plugin's in full", () => {
  expect(fullPaletteName('sea.depth', 'water')).toBe('sea.water');
  expect(fullPaletteName('sea.depth', 'tools.tools')).toBe('tools.tools');
});
