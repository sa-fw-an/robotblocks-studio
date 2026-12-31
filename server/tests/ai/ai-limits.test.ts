import { expect, test } from 'vitest';
import { makeAiLimit, readAiLimits } from '../../ai/ai-limits.ts';

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

function clock(start: number) {
  const time = { now: start };
  return { now: () => time.now, wait: (ms: number) => (time.now += ms) };
}

test('the limits have defaults, and each one can be set', () => {
  expect(readAiLimits({})).toEqual({
    perMinute: 10,
    perCallerDaily: 100,
    dailyTotal: 500,
    secondsPerAsk: 360,
  });
  expect(
    readAiLimits({ AI_PER_MINUTE: '3', AI_DAILY_TOTAL: '50', AI_SECONDS_PER_ASK: '100' }),
  ).toEqual({
    perMinute: 3,
    perCallerDaily: 100,
    dailyTotal: 50,
    secondsPerAsk: 100,
  });
  expect(() => readAiLimits({ AI_PER_CALLER_DAILY: 'lots' })).toThrow('AI_PER_CALLER_DAILY');
  // The app would stop waiting first.
  expect(() => readAiLimits({ AI_SECONDS_PER_ASK: '361' })).toThrow('360 or less');
});

test('a caller over the minute waits for the minute to pass', () => {
  const time = clock(0);
  const { checkLimit: check } = makeAiLimit(
    { perMinute: 2, perCallerDaily: 100, dailyTotal: 500, secondsPerAsk: 360 },
    time.now,
  );

  expect([check('1.2.3.4'), check('1.2.3.4'), check('1.2.3.4')]).toEqual([
    undefined,
    undefined,
    'too-many',
  ]);
  time.wait(MINUTE_MS);
  expect(check('1.2.3.4')).toBeUndefined();
});

test('a caller over the day waits for tomorrow, and others may still ask', () => {
  const time = clock(0);
  const { checkLimit: check } = makeAiLimit(
    { perMinute: 10, perCallerDaily: 2, dailyTotal: 500, secondsPerAsk: 360 },
    time.now,
  );

  expect([check('1.2.3.4'), check('1.2.3.4'), check('1.2.3.4')]).toEqual([
    undefined,
    undefined,
    'too-many-today',
  ]);
  expect(check('5.6.7.8')).toBeUndefined();
  // One home has many IPv6 addresses, and they all count as one caller.
  expect(['2001:db8::1', '2001:db8::2', '2001:db8::3'].map(check).at(-1)).toBe('too-many-today');
  time.wait(DAY_MS);
  expect(check('1.2.3.4')).toBeUndefined();
});

test("once everyone's calls for the day are used, no one may ask until tomorrow", () => {
  const time = clock(0);
  const limits = { perMinute: 10, perCallerDaily: 100, dailyTotal: 2, secondsPerAsk: 360 };
  const { checkLimit, takeCall } = makeAiLimit(limits, time.now);

  expect(checkLimit('1.1.1.1')).toBeUndefined();
  // One ask can take more than one call, like one more to the backup.
  expect([takeCall(), takeCall(), takeCall()]).toEqual([true, true, false]);
  expect(checkLimit('3.3.3.3')).toBe('all-used-today');
  time.wait(DAY_MS);
  expect(checkLimit('3.3.3.3')).toBeUndefined();
  expect(takeCall()).toBe(true);
});

test('a caller over both limits hears about the day, which lasts longer', () => {
  const { checkLimit: check } = makeAiLimit(
    { perMinute: 1, perCallerDaily: 1, dailyTotal: 500, secondsPerAsk: 360 },
    () => 0,
  );

  check('1.2.3.4');

  expect(check('1.2.3.4')).toBe('too-many-today');
});
