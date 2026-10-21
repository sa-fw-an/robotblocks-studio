import { expect, test } from 'vitest';
import { baseClock, createTestClock } from '../src/index';

test('the test clock jumps time at once and hands a tick to whoever started it', () => {
  const clock = createTestClock();
  const ticks: number[] = [];
  clock.start(() => ticks.push(clock.now()));
  clock.advance(0.5);
  clock.advance(0.25);

  expect(ticks).toEqual([0.5, 0.75]);
});

test('the test clock stops handing out ticks once stopped, but time still moves', () => {
  const clock = createTestClock();
  const ticks: number[] = [];
  clock.start(() => ticks.push(clock.now()));
  clock.stop();
  clock.advance(1);

  expect(ticks).toEqual([]);
  expect(clock.now()).toBe(1);
});

test('the base clock counts in seconds and never goes backwards', async () => {
  const first = baseClock.now();
  const second = baseClock.now();

  expect(second).toBeGreaterThanOrEqual(first);
  expect(await baseClock.ready()).toBe(true);
  expect(baseClock.outputDelay()).toBe(0);
});
