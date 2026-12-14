import { expect, test } from 'vitest';
import { findHandler } from '../routes.ts';
import type { Handler } from '../routes.ts';

const sayHello: Handler = () => Promise.resolve({ status: 200, body: 'hello' });

test('a route is found by its method and path', () => {
  expect(findHandler({ 'GET /hello': sayHello }, 'GET', '/hello')).toBe(sayHello);
});

test('the same path with another method is not found', () => {
  expect(findHandler({ 'GET /hello': sayHello }, 'POST', '/hello')).toBeUndefined();
});

test('a name every object has by itself is not a route', () => {
  expect(findHandler({}, 'constructor', '')).toBeUndefined();
  expect(findHandler({}, 'GET', '/__proto__')).toBeUndefined();
});
