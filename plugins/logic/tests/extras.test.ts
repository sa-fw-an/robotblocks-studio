import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import breakpoint from '../blocks/breakpoint';
import comment from '../blocks/comment';
import print from '../blocks/print';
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
