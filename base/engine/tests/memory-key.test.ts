import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { BlockCtx, PluginMemory } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeApi, makeProject, makeRunParts } from './test-program';

// The counter plugin's memory.ts. Only the counter plugin's own code holds this object.
const counterMemory: PluginMemory<{ count: number }> = { thread: { count: 0 } };

// What the counter plugin would put in its services.ts: it acts for the block that calls it.
const counterService = {
  bump(ctx: BlockCtx): void {
    ctx.memory(counterMemory).count += 1;
  },
};

const counterPlugin = definePlugin({
  memory: counterMemory,
  messages: ['said'],
  blocks: [
    defineBlock({
      name: 'say',
      palette: 'counter',
      shape: 'command',
      run(ctx) {
        ctx.send('counter.said', ctx.memory(counterMemory).count);
      },
    }),
  ],
});

const bumperPlugin = definePlugin({
  blocks: [
    defineBlock({
      name: 'bump',
      palette: 'bumper',
      shape: 'command',
      run(ctx) {
        ctx.service<typeof counterService>('counter').bump(ctx);
      },
    }),
  ],
});

test("a plugin's service uses its own thread memory for the block that called it (06 §5.1)", async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'bumper.bump', next: 'a2' },
      a2: { name: 'bumper.bump', next: 'a3' },
      a3: { name: 'counter.say' },
    },
    ['s1'],
  );
  const parts = makeRunParts(project, [
    { name: 'counter', contents: counterPlugin },
    { name: 'bumper', contents: bumperPlugin },
  ]);
  const apiWithCounter = makeApi(() => project, { counter: counterService });
  const result = await runHeadless({ ...parts, apiFor: () => apiWithCounter }, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(result.messages.find((message) => message.name === 'counter.said')?.data).toBe(2);
});
