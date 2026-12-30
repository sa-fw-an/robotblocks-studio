import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { formatTrace, runHeadless } from '../src/index';
import { makeProject, makeRunParts, saidWords } from './test-program';

const twoStacks = makeProject(
  {
    s1: { name: 'test.start', slots: { name: 'counter' }, inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 1 }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 0.5 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 2 } },
    s2: { name: 'test.start', slots: { name: '' }, inside: { do: 'b1' } },
    b1: { name: 'test.repeat', slots: { times: 2 }, inside: { do: 'b2' } },
    b2: { name: 'test.say', slots: { words: 'tick' }, next: 'b3' },
    b3: { name: 'test.wait', slots: { seconds: 0.25 } },
  },
  ['s1', 's2'],
);

const randomWords = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'r1' } },
    r1: { name: 'test.repeat', slots: { times: 5 }, inside: { do: 'r2' } },
    r2: { name: 'test.say', slots: { words: { block: 'r3' } }, next: 'r4' },
    r3: { name: 'test.random' },
    r4: { name: 'test.wait', slots: { seconds: 0.1 } },
    s2: { name: 'test.start', inside: { do: 'q1' } },
    q1: { name: 'test.say', slots: { words: { block: 'q2' } } },
    q2: { name: 'test.random' },
  },
  ['s1', 's2'],
);

const foreverProject = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'f1' } },
    f1: { name: 'test.forever', inside: { do: 'f2' } },
    f2: { name: 'test.say', slots: { words: 'again' }, next: 'f3' },
    f3: { name: 'test.wait', slots: { seconds: 1 } },
  },
  ['s1'],
);

test('two Start stacks run side by side, matching the golden trace', async () => {
  const result = await runHeadless(makeRunParts(twoStacks), { seed: 1 });
  const golden = readFileSync(new URL('golden/two-stacks.trace', import.meta.url), 'utf8');

  expect(formatTrace(result.messages)).toBe(golden.trimEnd());
});

test('the same program and seed give the same trace, 100 runs in a row', async () => {
  const first = formatTrace((await runHeadless(makeRunParts(randomWords), { seed: 7 })).messages);

  for (let run = 0; run < 100; run++) {
    const again = await runHeadless(makeRunParts(randomWords), { seed: 7 });
    expect(formatTrace(again.messages)).toBe(first);
  }
});

test('a different seed gives different random values', async () => {
  const first = await runHeadless(makeRunParts(randomWords), { seed: 7 });
  const second = await runHeadless(makeRunParts(randomWords), { seed: 8 });

  expect(saidWords(second.messages)).not.toEqual(saidWords(first.messages));
});

test('a plugged random block is worked out once per run of the block', async () => {
  const result = await runHeadless(makeRunParts(randomWords), { seed: 3 });

  expect(new Set(saidWords(result.messages)).size).toBe(6);
});

test('collapsed blocks still run everything they hide', async () => {
  const collapsed = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' }, collapsed: true },
      r1: { name: 'test.repeat', slots: { times: 3 }, inside: { do: 'r2' }, collapsed: true },
      r2: { name: 'test.say', slots: { words: 'tick' } },
    },
    ['s1'],
  );

  const result = await runHeadless(makeRunParts(collapsed), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['tick', 'tick', 'tick']);
});

test('a finished headless run says so', async () => {
  const result = await runHeadless(makeRunParts(twoStacks), { seed: 1 });

  expect(result.endReason).toBe('finished');
  expect(result.messages.at(-1)).toMatchObject({ name: 'run.finished', runTime: 0.5 });
});

test('a forever program stops at the time limit', async () => {
  const result = await runHeadless(makeRunParts(foreverProject), { seed: 1, maxTime: 5 });

  expect(result.endReason).toBe('timeLimit');
  expect(result.endTime).toBe(5);
  expect(saidWords(result.messages)).toHaveLength(6);
});

test('a run asked to run few blocks ends at that many', async () => {
  const result = await runHeadless(makeRunParts(foreverProject), { seed: 1, maxBlocks: 10 });

  expect(result.endReason).toBe('blockLimit');
  expect(saidWords(result.messages).length).toBeLessThan(10);
});

test('a run with errors ends with the reason error and lists them', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'x1' } }, x1: { name: 'test.fail' } },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.endReason).toBe('error');
  expect(result.errors).toHaveLength(1);
  expect(result.errors[0]?.data).toMatchObject({ block: 'x1', code: 'testFailed' });
});

test('a headless run has no outside triggers', async () => {
  const project = makeProject(
    {
      k1: { name: 'test.key', inside: { do: 'k2' } },
      k2: { name: 'test.say', slots: { words: 'pressed' } },
    },
    ['k1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual([]);
});

test('plugins are told the run is headless in reset', async () => {
  const resets: boolean[] = [];
  const parts = makeRunParts(twoStacks, [
    { name: 'watcher', contents: { run: { reset: (_api, run) => resets.push(run.isHeadless) } } },
  ]);
  await runHeadless(parts, { seed: 1 });

  expect(resets).toEqual([true]);
});

test('a repeat of 1e308 with an empty mouth ends at the block limit, before it fills the memory', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' } },
      r1: { name: 'test.repeat', slots: { times: 1e308 } },
    },
    ['s1'],
  );

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.endReason).toBe('blockLimit');
});

// Two million messages are quick on most computers, but a slow one needs longer than the usual limit.
const SLOW_COMPUTER_MILLISECONDS = 60_000;

test(
  'a repeat of 1e308 with a talking block ends before its messages fill the memory',
  async () => {
    const project = makeProject(
      {
        s1: { name: 'test.start', inside: { do: 'r1' } },
        r1: { name: 'test.repeat', slots: { times: 1e308 }, inside: { do: 'x1' } },
        x1: { name: 'test.say', slots: { words: 'again' } },
      },
      ['s1'],
    );

    const result = await runHeadless(makeRunParts(project), { seed: 1 });

    expect(result.endReason).toBe('blockLimit');
    expect(result.messages.length).toBeLessThan(2_100_000);
  },
  SLOW_COMPUTER_MILLISECONDS,
);
