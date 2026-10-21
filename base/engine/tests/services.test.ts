import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeProject, makeRunParts } from './test-program';

const askerPlugin = definePlugin({
  blocks: [
    defineBlock({
      name: 'ask',
      palette: 'test',
      shape: 'command',
      run(ctx) {
        const helper = ctx.service<object | undefined>('helper');
        ctx.send('asker.found', helper === undefined ? 'off' : 'on');
      },
    }),
  ],
  messages: ['found'],
});

test('ctx.service gives undefined for an optional need that is off', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'asker.ask' } },
    ['s1'],
  );
  const parts = makeRunParts(project, [
    { name: 'asker', contents: askerPlugin, optionalNeeds: ['helper'] },
  ]);
  const result = await runHeadless(parts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(result.messages.find((message) => message.name === 'asker.found')?.data).toBe('off');
});

test('ctx.service fails the block clearly when a need that is not optional lacks the service', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'asker.ask' } },
    ['s1'],
  );
  const parts = makeRunParts(project, [{ name: 'asker', contents: askerPlugin }]);
  const result = await runHeadless(parts, { seed: 1 });

  expect(result.errors).toMatchObject([
    {
      data: {
        block: 'a1',
        code: 'pluginBug',
        params: { detail: 'Error: No service called helper' },
      },
    },
  ]);
});
