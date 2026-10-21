import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import asFraction from '../blocks/as-fraction';
import breakpoint from '../blocks/breakpoint';
import comment from '../blocks/comment';
import print from '../blocks/print';
import toLetter from '../blocks/to-letter';
import wait from '../blocks/wait';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('wait moves this thread forward by its seconds', () => {
  const world = makeFakeWorld();

  runBlock(wait, world, { seconds: 2 });

  expect(world.waits).toEqual([{ kind: 'until', time: 2 }]);
});

test('print sends logic.printed with the text and the thread', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 'hello' });

  expect(world.sent).toEqual([{ name: 'logic.printed', data: { text: 'hello', thread: 1 } }]);
});

test('print writes numbers, fractions and yes/no as text', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 2.5 });
  runBlock(print, world, { value: makeFraction(1, 3) });
  runBlock(print, world, { value: true });

  expect(world.sent.map((message) => message.data)).toEqual([
    { text: '2.5', thread: 1 },
    { text: '1/3', thread: 1 },
    { text: 'yes', thread: 1 },
  ]);
});

test('breakpoint pauses the whole program', () => {
  const world = makeFakeWorld();

  runBlock(breakpoint, world);

  expect(world.pauseCount).toBe(1);
});

test('comment does nothing when it runs', () => {
  expect('run' in comment).toBe(false);
});

test('as-fraction turns 0.5 into the exact fraction 1/2', () => {
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.5 })).toEqual(makeFraction(1, 2));
});

test('as-fraction turns 0.333333 into 1/3', () => {
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.333333 })).toEqual(makeFraction(1, 3));
});

test('to-letter turns 65 into A and 97 into a', () => {
  expect(runBlock(toLetter, makeFakeWorld(), { value: 65 })).toBe('A');
  expect(runBlock(toLetter, makeFakeWorld(), { value: 97 })).toBe('a');
});

test('to-letter only takes whole numbers from 1', () => {
  expect(toLetter.slots?.value.rules).toMatchObject({ min: 1, whole: true });
});
