import { expect, test } from 'vitest';
import { createTestClock } from '../src/index';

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
