import { expect, test } from 'vitest';
import { firstFreeName } from '../src/index';

test('a free word is kept as it is', () => {
  expect(firstFreeName('go', () => false)).toBe('go');
});

test('a taken word gets the first free number after it', () => {
  const taken = new Set(['go', 'go1', 'go3']);

  expect(firstFreeName('go', (name) => taken.has(name))).toBe('go2');
});
