import { expect, test } from 'vitest';
import { findHandler } from '../routes.ts';

test('a name every object has by itself is not a route', () => {
  expect(findHandler({}, 'constructor', '')).toBeUndefined();
  expect(findHandler({}, 'GET', '/__proto__')).toBeUndefined();
});
