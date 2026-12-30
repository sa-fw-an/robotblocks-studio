import type { SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { startThread } from '../sung-run';
import type { SungThread } from '../sung-run';

function threadsOf(stacks: string[]): SungThread[] {
  const threads: SungThread[] = [];
  for (const stack of stacks) {
    const message: SentMessage = { name: 'run.threadStarted', data: { name: 'one', stack } };
    threads.push(startThread(threads, message));
  }
  return threads;
}

test('a thread is known by its stack and how many threads of it started before', () => {
  expect(threadsOf(['s1', 's2', 's1', 's1', 's2']).map(({ key }) => key)).toEqual([
    's1 0',
    's2 0',
    's1 1',
    's1 2',
    's2 1',
  ]);
});

test('a stack that starts thousands of threads does not slow the next one down', () => {
  const threads = threadsOf(Array.from({ length: 100_000 }, () => 's1'));

  expect(threads.at(-1)?.key).toBe('s1 99999');
});
