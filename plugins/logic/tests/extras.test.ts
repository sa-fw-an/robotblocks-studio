import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import asFraction from '../blocks/as-fraction';
import breakpoint from '../blocks/breakpoint';
import print from '../blocks/print';
import toLetter from '../blocks/to-letter';
import wait from '../blocks/wait';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('wait moves this thread forward by its seconds', () => {
  const world = makeFakeWorld();

  runBlock(wait, world, { seconds: 2 });

  expect(world.waits).toEqual([{ kind: 'until', time: 2 }]);
});

test('print sends logic.printed with the text, the thread and its own block', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 'hello' });

  expect(world.sent).toEqual([
    { name: 'logic.printed', data: { text: 'hello', thread: 1, block: 'block1' } },
  ]);
});

test.each([
  [2.5, '2.5'],
  [true, 'yes'],
  [makeFraction(39243, 200), '196.215'],
  [makeFraction(13081, 75), '174.41333333333333'],
  [0.1 + 0.2, '0.3'],
  [-1.2434497875801753e-14, '0'],
  [1.4142135623730951, '1.414213562373'],
])('print writes %s as %s', (value, words) => {
  const world = makeFakeWorld();
  runBlock(print, world, { value });
  expect(world.sent[0]?.data).toMatchObject({ text: words });
});

test('breakpoint pauses the whole program', () => {
  const world = makeFakeWorld();

  runBlock(breakpoint, world);

  expect(world.pauseCount).toBe(1);
});

test('as-fraction turns 0.5 into the fraction text 1/2, and 0.333333 into 1/3', () => {
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.5 })).toBe('1/2');
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.333333 })).toBe('1/3');
});

test('to-letter turns 65 into A, and a number below 1, like key code 0 before any key, into nothing', () => {
  const letters = [65, 97, 0, -3].map((value) => runBlock(toLetter, makeFakeWorld(), { value }));
  expect(letters).toEqual(['A', 'a', '', '']);
  expect(toLetter.slots?.value.rules).not.toHaveProperty('min');
});
