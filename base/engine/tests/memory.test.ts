import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeProject, makeRunParts, saidWords } from './test-program';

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
