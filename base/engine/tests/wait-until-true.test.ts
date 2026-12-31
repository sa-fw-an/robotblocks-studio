import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeProject, makeRunParts, saidWithTimes } from './test-program';

const waiter = definePlugin({
  blocks: [
    defineBlock({
      name: 'waitForHalfASecond',
      palette: 'test',
      shape: 'command',
      *run(ctx) {
        yield* ctx.waitUntilTrue(() => ctx.now() >= 0.5);
      },
    }),
  ],
});

test('a block waits for as long as its check is not true, then the next one runs', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'w1' } },
      w1: { name: 'waiter.waitForHalfASecond', next: 'a1' },
      a1: { name: 'test.say', slots: { words: 'go' } },
    },
    ['s1'],
  );
  const parts = makeRunParts(project, [{ name: 'waiter', contents: waiter }]);

  const [said] = saidWithTimes((await runHeadless(parts, { seed: 1 })).messages);

  expect(said?.[0]).toBe('go');
  expect(said?.[1]).toBeCloseTo(0.5, 1);
});
