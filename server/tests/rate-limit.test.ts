import { expect, test } from 'vitest';
import { makeRateLimit } from '../rate-limit.ts';

test('an IP address may call as often as the limit, then not', () => {
  const limit = makeRateLimit(2, 1000);

  expect([0, 1, 2].map((nowMs) => limit.isAllowed('a', nowMs))).toEqual([true, true, false]);
});

test('each IP address has its own count', () => {
  const limit = makeRateLimit(1, 1000);
  limit.isAllowed('a', 0);

  expect(limit.isAllowed('b', 0)).toBe(true);
});

test('a new window starts the count again', () => {
  const limit = makeRateLimit(1, 1000);
  limit.isAllowed('a', 0);

  expect(limit.isAllowed('a', 1000)).toBe(true);
});
