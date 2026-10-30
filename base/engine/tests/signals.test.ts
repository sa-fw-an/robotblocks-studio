import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeProject, makeRunParts, saidWords } from './test-program';

test("'break' leaves a loop, and the blocks after the loop still run", async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.repeat', slots: { times: 5 }, inside: { do: 'a2' }, next: 'a4' },
      a2: { name: 'test.say', slots: { words: 'inside' }, next: 'a3' },
      a3: { name: 'test.stop' },
      a4: { name: 'test.say', slots: { words: 'after' } },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['inside', 'after']);
});

test('a signal that nobody catches ends the thread', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.say', slots: { words: 'before' }, next: 'a2' },
      a2: { name: 'test.stop' },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['before']);
  expect(result.endReason).toBe('finished');
});

test('an empty mouth runs nothing, with no error', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.repeat', slots: { times: 3 }, next: 'a2' },
      a2: { name: 'test.say', slots: { words: 'done' } },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['done']);
  expect(result.errors).toEqual([]);
});

test('eachTimes runs each block of a mouth that many times in a row, a whole repeat included', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.eachTwice', inside: { do: 'a2' } },
      a2: { name: 'test.repeat', slots: { times: 2 }, inside: { do: 'a3' }, next: 'a5' },
      a3: { name: 'test.say', slots: { words: 'A' }, next: 'a4' },
      a4: { name: 'test.say', slots: { words: 'B' } },
      a5: { name: 'test.say', slots: { words: 'C' } },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'C', 'C']);
});

test('a signal inside an eachTimes mouth stops the copies and the blocks after it', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.eachTwice', inside: { do: 'a2' }, next: 'a4' },
      a2: { name: 'test.stop', next: 'a3' },
      a3: { name: 'test.say', slots: { words: 'inside' } },
      a4: { name: 'test.say', slots: { words: 'after' } },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual([]);
});

test('a backward mouth also runs the stacks it calls backward, as v3 retrograde does', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.backward', inside: { do: 'a2' } },
      a2: { name: 'test.call', slots: { name: 'part' }, next: 'a3' },
      a3: { name: 'test.say', slots: { words: 'C' } },
      p1: { name: 'test.action', slots: { name: 'part' }, inside: { do: 'p2' } },
      p2: { name: 'test.say', slots: { words: 'A' }, next: 'p3' },
      p3: { name: 'test.say', slots: { words: 'B' } },
    },
    ['s1', 'p1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['C', 'B', 'A']);
});

test('a mouth inside a backward mouth still runs forward, as in v3', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.backward', inside: { do: 'a2' }, next: 'a5' },
      a2: { name: 'test.repeat', slots: { times: 1 }, inside: { do: 'a3' } },
      a3: { name: 'test.say', slots: { words: 'A' }, next: 'a4' },
      a4: { name: 'test.say', slots: { words: 'B' } },
      a5: { name: 'test.call', slots: { name: 'part' } },
      p1: { name: 'test.action', slots: { name: 'part' }, inside: { do: 'p2' } },
      p2: { name: 'test.say', slots: { words: 'C' }, next: 'p3' },
      p3: { name: 'test.say', slots: { words: 'D' } },
    },
    ['s1', 'p1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['A', 'B', 'C', 'D']);
});
