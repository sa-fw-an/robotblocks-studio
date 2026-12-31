import { expect, test } from 'vitest';
import { corsHeaders } from '../cors.ts';

const ALLOWED = ['http://localhost:5173'];

test('an allowed page may read the answers', () => {
  const headers = corsHeaders('http://localhost:5173', ALLOWED);

  expect(headers['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(headers['access-control-allow-headers']).toBe('authorization, content-type');
});

test('a page that is not allowed, or no page, like a terminal, gets no CORS headers', () => {
  for (const origin of ['http://other.test', undefined]) {
    expect(corsHeaders(origin, ALLOWED)['access-control-allow-origin'], origin).toBeUndefined();
  }
});
