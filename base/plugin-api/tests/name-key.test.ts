import { expect, test } from 'vitest';
import { nameKey } from '../src/index';

test('names match whatever their case and spaces, but not with other words', () => {
  expect(nameKey('  My   Box ')).toBe(nameKey('my box'));
  expect(nameKey('box 1')).not.toBe(nameKey('box 2'));
});
