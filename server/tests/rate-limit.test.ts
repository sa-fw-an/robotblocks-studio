import { expect, test } from 'vitest';
import { makeRateLimit } from '../rate-limit.ts';

const TEN_A_MINUTE = { most: 10, windowMs: 60_000 };

test('a caller may call as often as the rule says, then must wait', () => {
  let time = 0;
  const isAllowed = makeRateLimit(TEN_A_MINUTE, () => time);

  const firstTen = Array.from({ length: 10 }, () => isAllowed('10.0.0.1'));

  expect(firstTen.every((allowed) => allowed)).toBe(true);
  expect(isAllowed('10.0.0.1')).toBe(false);
  time = 60_001;
  expect(isAllowed('10.0.0.1')).toBe(true);
});

test('each caller has a limit of their own', () => {
  const isAllowed = makeRateLimit(TEN_A_MINUTE, () => 0);
  for (let call = 0; call < 10; call += 1) isAllowed('10.0.0.1');

  expect(isAllowed('10.0.0.2')).toBe(true);
});

test('a caller with no call in the window is forgotten', () => {
  let time = 0;
  const callTimes = new Map<string, number[]>();
  const isAllowed = makeRateLimit(TEN_A_MINUTE, () => time, callTimes);
  isAllowed('10.0.0.1');

  time = 60_001;
  isAllowed('10.0.0.2');

  expect([...callTimes.keys()]).toEqual(['10.0.0.2']);
});

test('addresses in one IPv6 /56 share one limit', () => {
  const isAllowed = makeRateLimit({ most: 1, windowMs: 60_000 }, () => 0);
  isAllowed('2001:db8:1:2::1');

  expect(isAllowed('2001:db8:1:ff::99')).toBe(false);
  expect(isAllowed('2001:db8:1:100::1')).toBe(true);
});
