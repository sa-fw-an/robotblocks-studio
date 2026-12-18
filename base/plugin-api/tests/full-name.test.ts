import { expect, test } from 'vitest';
import { pluginOfName } from '../src/index';

test('the plugin of a full name is the part before the first dot', () => {
  expect(pluginOfName('sea.depth')).toBe('sea');
  expect(pluginOfName('sea.waves.big')).toBe('sea');
});

test('a name with no dot is its own plugin, like a service name', () => {
  expect(pluginOfName('sound')).toBe('sound');
});
