import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { PluginMemory } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

test('Play threads get fresh thread memory from memory.ts, made for their own thread', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.setMood', slots: { mood: 'happy' }, next: 'a2' },
      a2: { name: 'test.sayMemory' },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.sayMemory' },
    },
    ['s1', 's2'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual([
    { mood: 'happy', stack: 's1' },
    { mood: 'calm', stack: 's2' },
  ]);
});

test('a started thread copies only the copyFromStarter fields from the thread that started it', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.setMood', slots: { mood: 'excited' }, next: 'a2' },
      a2: { name: 'test.signal', slots: { name: 'go' } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.sayMemory' },
    },
    ['s1', 'r1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual([{ mood: 'excited', stack: 'r1' }]);
});

const bagMemory: PluginMemory<{ things: string[] }> = {
  thread: { things: [] },
  copyFromStarter: ['things'],
};
const bag = definePlugin({
  memory: bagMemory,
  messages: ['holds'],
  blocks: [
    defineBlock({
      name: 'add',
      palette: 'bag',
      shape: 'command',
      run(ctx) {
        const { things } = ctx.memory(bagMemory);
        things.push('shell');
        ctx.send('bag.holds', things.length);
      },
    }),
  ],
});

test('a list a started thread copied is its own: adding to it changes nothing for its starter', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'bag.add', next: 'a2' },
      a2: { name: 'test.signal', slots: { name: 'go' }, next: 'a3' },
      a3: { name: 'test.wait', slots: { seconds: 1 }, next: 'a4' },
      a4: { name: 'bag.add' },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'bag.add' },
    },
    ['s1', 'r1'],
  );
  const parts = makeRunParts(project, [{ name: 'bag', contents: bag }]);
  const { messages } = await runHeadless(parts, { seed: 1 });

  const held = messages.filter((message) => message.name === 'bag.holds');
  expect(held.map((message) => message.data)).toEqual([1, 2, 2]);
});

const totalProject = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.addToTotal' },
    c1: { name: 'test.addToTotal' },
  },
  ['s1', 'c1'],
);

test('shared memory is made fresh on every Play', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(totalProject));
  await engine.play(1);
  clock.advance(0);
  await engine.play(1);
  clock.advance(0);

  expect(saidWords(messages)).toEqual([1, 1]);
});

test('shared memory is kept for a clicked stack', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(totalProject));
  await engine.play(1);
  clock.advance(1);
  await engine.clickStack('c1', 1);
  clock.advance(0);

  expect(saidWords(messages)).toEqual([1, 2]);
});

const randomProject = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: { block: 'r1' } }, next: 'a2' },
    r1: { name: 'test.random' },
    a2: { name: 'test.wait', slots: { seconds: 5 } },
    c1: { name: 'test.say', slots: { words: { block: 'r2' } } },
    r2: { name: 'test.random' },
  },
  ['s1', 'c1'],
);

test('a stack clicked while stopped starts a new run with the seed handed in', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(randomProject));
  await engine.clickStack('c1', 1);
  clock.advance(1);
  await engine.clickStack('c1', 2);
  clock.advance(1);

  const [first, second] = saidWords(messages);
  expect(second).not.toBe(first);
});

async function clickWhileRunning(clickSeed: number): Promise<unknown> {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(randomProject));
  await engine.play(7);
  clock.advance(1);
  await engine.clickStack('c1', clickSeed);
  clock.advance(0);
  return saidWords(messages)[1];
}

test("a stack clicked while running keeps the run's seed", async () => {
  expect(await clickWhileRunning(1)).toBe(await clickWhileRunning(2));
});

test('a clicked stack gets default thread memory: it has no starter', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.setMood', slots: { mood: 'grumpy' }, next: 'a2' },
      a2: { name: 'test.wait', slots: { seconds: 5 } },
      c1: { name: 'test.sayMemory' },
    },
    ['s1', 'c1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  clock.advance(0);
  await engine.clickStack('c1', 1);
  clock.advance(0.1);

  expect(saidWords(messages)).toEqual([{ mood: 'calm', stack: 'c1' }]);
});

test("a block can't use a memory.ts that belongs to no plugin", async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'other.peek' } },
    ['s1'],
  );
  const parts = makeRunParts(project, [
    {
      name: 'other',
      contents: {
        memory: { thread: { secret: 1 } },
        blocks: [
          {
            name: 'peek',
            palette: 'other',
            shape: 'command',
            run(ctx) {
              ctx.memory({ thread: { secret: 1 } });
            },
          },
        ],
      },
    },
  ]);
  const result = await runHeadless(parts, { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { block: 'a1', code: 'pluginBug' } }]);
});
