import { expect, test } from 'vitest';
import { corsHeaders, mayChange } from '../cors.ts';

const ALLOWED = ['http://localhost:5173'];

test('an allowed page may read the answers', () => {
  const headers = corsHeaders('http://localhost:5173', ALLOWED);

  expect(headers['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(headers['access-control-allow-headers']).toBe('authorization, content-type');
});

test('a page that is not allowed gets no CORS headers', () => {
  expect(corsHeaders('http://other.test', ALLOWED)['access-control-allow-origin']).toBeUndefined();
});

test('a call with no page, like from a terminal, gets no CORS headers', () => {
  expect(corsHeaders(undefined, ALLOWED)['access-control-allow-origin']).toBeUndefined();
});

const JSON_POST = { method: 'POST', contentType: 'application/json; charset=utf-8' };

test('a GET may always run: it changes nothing', () => {
  expect(
    mayChange({ method: 'GET', contentType: undefined, origin: 'http://other.test' }, ALLOWED),
  ).toBe(true);
});

test('a JSON POST may run from an allowed page, or from no page, like curl', () => {
  expect(mayChange({ ...JSON_POST, origin: 'http://localhost:5173' }, ALLOWED)).toBe(true);
  expect(mayChange({ ...JSON_POST, origin: undefined }, ALLOWED)).toBe(true);
});

test('a POST from a page that is not allowed, or that is not JSON, may not run', () => {
  expect(mayChange({ ...JSON_POST, origin: 'http://other.test' }, ALLOWED)).toBe(false);
  expect(mayChange({ method: 'POST', contentType: 'text/plain', origin: undefined }, ALLOWED)).toBe(
    false,
  );
});
