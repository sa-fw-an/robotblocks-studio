import { expect, test } from 'vitest';
import { makeRateLimit } from '../ai/rate-limit.ts';

test('a caller may ask 10 times a minute, then must wait', () => {
  let time = 0;
  const isAllowed = makeRateLimit(() => time);

  const firstTen = Array.from({ length: 10 }, () => isAllowed('10.0.0.1'));

  expect(firstTen.every((allowed) => allowed)).toBe(true);
  expect(isAllowed('10.0.0.1')).toBe(false);
  time = 60_001;
  expect(isAllowed('10.0.0.1')).toBe(true);
});

test('each caller has a limit of their own', () => {
  const isAllowed = makeRateLimit(() => 0);
  for (let ask = 0; ask < 10; ask += 1) isAllowed('10.0.0.1');

  expect(isAllowed('10.0.0.2')).toBe(true);
});

test('a caller with no ask in the last minute is forgotten', () => {
  let time = 0;
  const askTimes = new Map<string, number[]>();
  const isAllowed = makeRateLimit(() => time, askTimes);
  isAllowed('10.0.0.1');

  time = 60_001;
  isAllowed('10.0.0.2');

  expect([...askTimes.keys()]).toEqual(['10.0.0.2']);
});
