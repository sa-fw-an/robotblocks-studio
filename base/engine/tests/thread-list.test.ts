import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { PluginMemory, ThreadStatus } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts } from './test-program';

const counterMemory: PluginMemory<{ count: number; secret: string }> = {
  thread: { count: 0, secret: 'hidden' },
  showInStatus: ['count'],
};

// `count` adds one to this thread's count; `peek` reports what every thread's count is, as ensemble would.
function makeCounter(peeked: (number | undefined)[], listed: ThreadStatus[][]) {
  return definePlugin({
    memory: counterMemory,
    blocks: [
      defineBlock({
        name: 'count',
        palette: 'test',
        shape: 'command',
        run(ctx) {
          ctx.memory(counterMemory).count += 1;
        },
      }),
      defineBlock({
        name: 'peek',
        palette: 'test',
        shape: 'command',
        run(ctx) {
          listed.push(ctx.listThreads());
          for (const id of [1, 2, 3]) peeked.push(ctx.memoryOf(id, counterMemory)?.count);
        },
      }),
    ],
  });
}

const twoCounters = makeProject(
  {
    s1: { name: 'test.start', slots: { name: 'one' }, inside: { do: 'c1' } },
    c1: { name: 'counter.count', next: 'c2' },
    c2: { name: 'counter.count', next: 'w1' },
    w1: { name: 'test.wait', slots: { seconds: 1 } },
    s2: { name: 'test.start', slots: { name: 'two' }, inside: { do: 'd1' } },
    d1: { name: 'counter.count', next: 'p1' },
    p1: { name: 'counter.peek' },
  },
  ['s1', 's2'],
);

function partsWithCounter(peeked: (number | undefined)[] = [], listed: ThreadStatus[][] = []) {
  return makeRunParts(twoCounters, [{ name: 'counter', contents: makeCounter(peeked, listed) }]);
}

test('the live run lists its threads with only the fields plugins show in status', async () => {
  const { engine, clock } = makeLiveEngine(partsWithCounter());
  await engine.play(1);
  clock.advance(0.5);

  expect(engine.listThreads()).toEqual([
    { id: 1, name: 'one', stack: 's1', home: 's1', time: 1, fields: { 'counter.count': 2 } },
  ]);
});

test('a block reads how far another running thread has counted, and nothing from no thread', async () => {
  const peeked: (number | undefined)[] = [];
  await runHeadless(partsWithCounter(peeked), { seed: 1 });

  expect(peeked).toEqual([2, 1, undefined]);
});

test('a block lists every running thread, itself included', async () => {
  const listed: ThreadStatus[][] = [];
  await runHeadless(partsWithCounter([], listed), { seed: 1 });

  expect(listed[0]?.map((thread) => thread.name)).toEqual(['one', 'two']);
});

test('changing a listed field changes nothing in the running thread', async () => {
  const { engine, clock } = makeLiveEngine(partsWithCounter());
  await engine.play(1);
  clock.advance(0.5);
  const [listed] = engine.listThreads();
  if (listed !== undefined) listed.fields['counter.count'] = 99;

  expect(engine.listThreads()[0]?.fields).toEqual({ 'counter.count': 2 });
});

// `tally` counts in shared memory; each thread's status shows the shared total beside its own count.
const tallyMemory: PluginMemory<{ mine: number }, { total: number }> = {
  thread: { mine: 0 },
  shared: { total: 0 },
  statusFields: (thread, shared) => ({ mine: thread.mine, total: shared.total }),
};

const tallyPlugin = definePlugin({
  memory: tallyMemory,
  blocks: [
    defineBlock({
      name: 'tally',
      palette: 'test',
      shape: 'command',
      run(ctx) {
        ctx.memory(tallyMemory).mine += 1;
        ctx.sharedMemory(tallyMemory).total += 1;
      },
    }),
  ],
});

test('a plugin can work out status fields from thread memory and shared memory', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', slots: { name: 'one' }, inside: { do: 't1' } },
      t1: { name: 'tally.tally', next: 't2' },
      t2: { name: 'tally.tally', next: 'w1' },
      w1: { name: 'test.wait', slots: { seconds: 1 } },
    },
    ['s1'],
  );
  const { engine, clock } = makeLiveEngine(
    makeRunParts(project, [{ name: 'tally', contents: tallyPlugin }]),
  );
  await engine.play(1);
  clock.advance(0.5);

  expect(engine.listThreads()[0]?.fields).toEqual({ 'tally.mine': 2, 'tally.total': 2 });
});
