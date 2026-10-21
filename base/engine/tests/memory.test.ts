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

test("a stack clicked after a run uses that run's seed, not the one handed in", async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.say', slots: { words: { block: 'r1' } } },
      r1: { name: 'test.random' },
      c1: { name: 'test.say', slots: { words: { block: 'r2' } } },
      r2: { name: 'test.random' },
    },
    ['s1', 'c1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(7);
  clock.advance(1);
  await engine.clickStack('c1', 99);
  clock.advance(0);

  const [played, clicked] = saidWords(messages);
  expect(clicked).toBe(played);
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

test("a block can only use its own plugin's memory", async () => {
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
