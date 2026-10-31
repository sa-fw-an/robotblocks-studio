import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import type { RunMessage } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts } from './test-program';

const taggerPlugin = definePlugin({
  messages: ['sent'],
  blocks: [
    defineBlock({
      name: 'send-id',
      palette: 'tagger',
      shape: 'command',
      slots: {
        from: { type: 'text', default: '' },
        later: { type: 'text', default: '', lazy: true },
      },
      *run(ctx, slots) {
        const later = yield* ctx.value('later');
        ctx.send('tagger.sent', { block: ctx.block, from: slots.from, later });
      },
    }),
    defineBlock({
      name: 'my-id',
      palette: 'tagger',
      shape: 'value',
      gives: 'text',
      run: (ctx) => ctx.block,
    }),
  ],
});

const project = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: {
      name: 'tagger.send-id',
      slots: { from: { block: 'v1' }, later: { block: 'v2' } },
    },
    v1: { name: 'tagger.my-id' },
    v2: { name: 'tagger.my-id' },
  },
  ['s1'],
);

const parts = makeRunParts(project, [{ name: 'tagger', contents: taggerPlugin }]);

function sentData(messages: readonly RunMessage[]): unknown[] {
  return messages
    .filter((message) => message.name === 'tagger.sent')
    .map((message) => message.data);
}

test('ctx.block is the id of the block whose run it belongs to, in a headless render', async () => {
  const result = await runHeadless(parts, { seed: 1 });

  expect(sentData(result.messages)).toEqual([{ block: 'a1', from: 'v1', later: 'v2' }]);
});

test('ctx.block is the id of the block whose run it belongs to, in a live run', async () => {
  const { engine, clock, messages } = makeLiveEngine(parts);
  await engine.play(1);
  clock.advance(0);

  expect(sentData(messages)).toEqual([{ block: 'a1', from: 'v1', later: 'v2' }]);
});
