import { expect, test } from 'vitest';
import { nameKey } from '../src/index';

test('names match whatever their case and spaces', () => {
  expect(nameKey('  My   Box ')).toBe(nameKey('my box'));
});

test('names with other words do not match', () => {
  expect(nameKey('box 1')).not.toBe(nameKey('box 2'));
});
