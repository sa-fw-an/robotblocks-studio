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

test('print sends logic.printed with the text, the thread and its own block', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 'hello' });

  expect(world.sent).toEqual([
    { name: 'logic.printed', data: { text: 'hello', thread: 1, block: 'block1' } },
  ]);
});

test('print writes numbers and yes/no as text', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 2.5 });
  runBlock(print, world, { value: true });

  expect(world.sent.map((message) => message.data)).toEqual([
    { text: '2.5', thread: 1, block: 'block1' },
    { text: 'yes', thread: 1, block: 'block1' },
  ]);
});

test('print writes a fraction as a decimal: 39243/200 is 196.215', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: makeFraction(39243, 200) });
  runBlock(print, world, { value: makeFraction(13081, 75) });

  expect(world.sent.map((message) => message.data)).toEqual([
    { text: '196.215', thread: 1, block: 'block1' },
    { text: '174.41333333333333', thread: 1, block: 'block1' },
  ]);
});

test('print leaves out the tiny errors of plain numbers', () => {
  const world = makeFakeWorld();

  runBlock(print, world, { value: 0.1 + 0.2 });
  runBlock(print, world, { value: -1.2434497875801753e-14 });
  runBlock(print, world, { value: 1.4142135623730951 });

  expect(world.sent.map((message) => message.data)).toEqual([
    { text: '0.3', thread: 1, block: 'block1' },
    { text: '0', thread: 1, block: 'block1' },
    { text: '1.414213562373', thread: 1, block: 'block1' },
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

test('as-fraction turns 0.5 into the fraction text 1/2', () => {
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.5 })).toBe('1/2');
});

test('as-fraction turns 0.333333 into 1/3', () => {
  expect(runBlock(asFraction, makeFakeWorld(), { value: 0.333333 })).toBe('1/3');
});

test('to-letter turns 65 into A and 97 into a', () => {
  expect(runBlock(toLetter, makeFakeWorld(), { value: 65 })).toBe('A');
  expect(runBlock(toLetter, makeFakeWorld(), { value: 97 })).toBe('a');
});

test('to-letter only takes whole numbers', () => {
  expect(toLetter.slots?.value.rules).toMatchObject({ whole: true });
});

test('to-letter gives no letter for a number below 1, like key code 0 before any key', () => {
  expect(toLetter.slots?.value.rules).not.toHaveProperty('min');
  expect(runBlock(toLetter, makeFakeWorld(), { value: 0 })).toBe('');
  expect(runBlock(toLetter, makeFakeWorld(), { value: -3 })).toBe('');
});
