import { expect, test } from 'vitest';
import { corsHeaders } from '../cors.ts';

const ALLOWED = ['http://localhost:5173'];

test('an allowed page may read the answers', () => {
  const headers = corsHeaders('http://localhost:5173', ALLOWED);

  expect(headers['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(headers['access-control-allow-headers']).toBe('content-type');
});

test('a page that is not allowed gets no CORS headers', () => {
  expect(corsHeaders('http://other.test', ALLOWED)['access-control-allow-origin']).toBeUndefined();
});

test('a call with no page, like from a terminal, gets no CORS headers', () => {
  expect(corsHeaders(undefined, ALLOWED)['access-control-allow-origin']).toBeUndefined();
});
