import type { ProjectBlock, ThreadStartCtx } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import type { RunMessage } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

function namedMessages(messages: readonly RunMessage[], name: string): RunMessage[] {
  return messages.filter((message) => message.name === name);
}

test('stack order is start order, whatever the screen position', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.say', slots: { words: 'first in the list?' } },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.say', slots: { words: 'second' } },
    },
    ['s2', 's1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['second', 'first in the list?']);
});

test("a trigger from a block starts every matching stack at the sender's time, after it", async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.wait', slots: { seconds: 1 }, next: 'a2' },
      a2: { name: 'test.signal', slots: { name: 'go' }, next: 'a3' },
      a3: { name: 'test.say', slots: { words: 'sent' } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.say', slots: { words: 'got it' } },
      r3: { name: 'test.receive', slots: { name: 'other' }, inside: { do: 'r4' } },
      r4: { name: 'test.say', slots: { words: 'wrong name' } },
      r5: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r6' } },
      r6: { name: 'test.say', slots: { words: 'got it too' } },
    },
    ['s1', 'r1', 'r3', 'r5'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });
  const said = namedMessages(result.messages, 'test.said');

  expect(said.map((message) => message.data)).toEqual(['sent', 'got it', 'got it too']);
  expect(said.map((message) => message.runTime)).toEqual([1, 1, 1]);
});

test('starting a stack that is running restarts it with a new id', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.signal', slots: { name: 'go' }, next: 'a2' },
      a2: { name: 'test.wait', slots: { seconds: 0.5 }, next: 'a3' },
      a3: { name: 'test.signal', slots: { name: 'go' } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.wait', slots: { seconds: 1 }, next: 'r3' },
      r3: { name: 'test.say', slots: { words: 'done' } },
    },
    ['s1', 'r1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });
  const ended = namedMessages(result.messages, 'run.threadEnded');

  expect(ended[0]).toMatchObject({ thread: 2, runTime: 0.5 });
  expect(namedMessages(result.messages, 'test.said')).toMatchObject([
    { thread: 3, runTime: 1.5, data: 'done' },
  ]);
});

test('a stack started for another home runs with that home, once for each home', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.startFor', slots: { top: 'h1', home: 'x' }, next: 'a2' },
      a2: { name: 'test.startFor', slots: { top: 'h1', home: 'y' } },
      h1: { name: 'test.wait', slots: { seconds: 1 }, next: 'h2' },
      h2: { name: 'test.sayHome' },
    },
    ['s1', 'h1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['x', 'y']);
});

test("a thread started by a block starts at that block's time and follows the restart rule", async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.wait', slots: { seconds: 2 }, next: 'a2' },
      a2: { name: 'test.startStack', slots: { top: 'h1' }, next: 'a3' },
      a3: { name: 'test.startStack', slots: { top: 'h1' } },
      h1: { name: 'test.say', slots: { words: 'helping' } },
    },
    ['s1', 'h1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });
  const started = namedMessages(result.messages, 'run.threadStarted');

  expect(started.map((message) => [message.thread, message.runTime])).toEqual([
    [1, 0],
    [2, 2],
    [3, 2],
  ]);
  expect(namedMessages(result.messages, 'test.said')).toMatchObject([
    { data: 2 },
    { data: 3 },
    { thread: 3, data: 'helping' },
  ]);
});

const helperProject = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.startHelper', slots: { top: 'h1' }, next: 'a2' },
    a2: { name: 'test.startHelper', slots: { top: 'h1' }, next: 'a3' },
    a3: { name: 'test.wait', slots: { seconds: 1 } },
    s2: { name: 'test.start', inside: { do: 'b1' } },
    b1: { name: 'test.startHelper', slots: { top: 'h1' }, next: 'b2' },
    b2: { name: 'test.wait', slots: { seconds: 3 } },
    h1: { name: 'test.wait', slots: { seconds: 2 }, next: 'h2' },
    h2: { name: 'test.say', slots: { words: 'helper finished' } },
  },
  ['s1', 's2', 'h1'],
);

test('a helper ends when its owner ends', async () => {
  const result = await runHeadless(makeRunParts(helperProject), { seed: 1 });
  const ended = namedMessages(result.messages, 'run.threadEnded');

  expect(ended.slice(0, 3).map((message) => [message.thread, message.runTime])).toEqual([
    [3, 0],
    [4, 1],
    [1, 1],
  ]);
});

test('a helper restarts per owner: each owner keeps its own', async () => {
  const result = await runHeadless(makeRunParts(helperProject), { seed: 1 });

  expect(namedMessages(result.messages, 'test.said')).toMatchObject([
    { thread: 5, runTime: 2, data: 'helper finished' },
  ]);
});

test('when too many threads would run, the starting block fails and the rest keep going', async () => {
  const blocks: Record<string, ProjectBlock> = {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.signal', slots: { name: 'go' } },
  };
  const tops = ['s1'];
  for (let i = 0; i < 501; i++) {
    blocks[`r${i}`] = { name: 'test.receive', slots: { name: 'go' }, inside: { do: `w${i}` } };
    blocks[`w${i}`] = { name: 'test.wait', slots: { seconds: 1 }, next: `d${i}` };
    blocks[`d${i}`] = { name: 'test.say', slots: { words: 'done' } };
    tops.push(`r${i}`);
  }
  const result = await runHeadless(makeRunParts(makeProject(blocks, tops)), { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { block: 'a1', code: 'tooManyThreads' } }]);
  expect(saidWords(result.messages)).toHaveLength(499);
});

function makeBusyProject(extraBlocks: Record<string, ProjectBlock>, extraTops: string[]) {
  const blocks: Record<string, ProjectBlock> = { ...extraBlocks };
  const tops: string[] = [];
  for (let i = 0; i < 500; i++) {
    blocks[`s${i}`] = { name: 'test.start', inside: { do: `w${i}` } };
    blocks[`w${i}`] = { name: 'test.wait', slots: { seconds: 1 } };
    tops.push(`s${i}`);
  }
  return makeProject(blocks, [...tops, ...extraTops]);
}

test('a Play stack past the thread limit is reported, and the other stacks run', async () => {
  const extra = { x1: { name: 'test.start' } };
  const result = await runHeadless(makeRunParts(makeBusyProject(extra, ['x1'])), { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { block: 'x1', code: 'tooManyThreads' } }]);
  expect(namedMessages(result.messages, 'run.threadEnded')).toHaveLength(500);
});

test('an outside trigger past the thread limit is reported instead of thrown', async () => {
  const extra = { k1: { name: 'test.key' } };
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(makeBusyProject(extra, ['k1'])));
  await engine.play(1);
  clock.advance(0);
  engine.trigger('test.keyPressed', null);

  const errors = namedMessages(messages, 'run.blockFailed');
  expect(errors).toMatchObject([{ data: { block: 'k1', code: 'tooManyThreads' } }]);
});

const waitingProject = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.signalAndWait', slots: { name: 'go' }, next: 'a2' },
    a2: { name: 'test.say', slots: { words: 'after' } },
    r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
    r2: { name: 'test.wait', slots: { seconds: 1 } },
    r3: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r4' } },
    r4: { name: 'test.wait', slots: { seconds: 2 } },
  },
  ['s1', 'r1', 'r3'],
);

test('waiting for threads carries on when every one of them has ended', async () => {
  const result = await runHeadless(makeRunParts(waitingProject), { seed: 1 });

  expect(namedMessages(result.messages, 'test.said')).toMatchObject([{ runTime: 2 }]);
});

test('waiting for no threads carries on at once, keeping the turn', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.signalAndWait', slots: { name: 'nobody' }, next: 'a2' },
      a2: { name: 'test.say', slots: { words: 'first' } },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.say', slots: { words: 'second' } },
    },
    ['s1', 's2'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWords(result.messages)).toEqual(['first', 'second']);
});

test('a waiting thread carries on when the thread it waits for is restarted by another', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.signalAndWait', slots: { name: 'go' }, next: 'a2' },
      a2: { name: 'test.say', slots: { words: 'carried on' } },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.wait', slots: { seconds: 1 }, next: 'b2' },
      b2: { name: 'test.signal', slots: { name: 'go' } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.wait', slots: { seconds: 5 } },
    },
    ['s1', 's2', 'r1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(namedMessages(result.messages, 'test.said')).toMatchObject([
    { data: 'carried on', runTime: 1 },
  ]);
});

const selfStarting = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.signal', slots: { name: 'again' } },
    r1: { name: 'test.receive', slots: { name: 'again' }, inside: { do: 'r2' } },
    r2: { name: 'test.say', slots: { words: 'before' }, next: 'r3' },
    r3: { name: 'test.signal', slots: { name: 'again' }, next: 'r4' },
    r4: { name: 'test.say', slots: { words: 'after' } },
  },
  ['s1', 'r1'],
);

test('a stack that triggers itself restarts, so the blocks after the trigger never run', async () => {
  const result = await runHeadless(makeRunParts(selfStarting), { seed: 1, maxTime: 0.05 });
  const said = namedMessages(result.messages, 'test.said');

  expect(said.length).toBeGreaterThan(1);
  expect(said.every((message) => message.data === 'before')).toBe(true);
  expect(new Set(said.map((message) => message.thread)).size).toBe(said.length);
});

test('a stack restarting itself still gets the loop guard wait, so time moves on', async () => {
  const result = await runHeadless(makeRunParts(selfStarting), { seed: 1, maxTime: 0.02 });

  expect(result.endReason).toBe('timeLimit');
});

test('the threadStarted hook runs once for each thread, with its info and start time', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.wait', slots: { seconds: 1 }, next: 'a2' },
      a2: { name: 'test.signal', slots: { name: 'go' } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.say', slots: { words: 'got it' } },
    },
    ['s1', 'r1'],
  );
  const started: unknown[] = [];
  const threadStarted = (_api: unknown, ctx: ThreadStartCtx) => {
    started.push({ ...ctx.thread, at: ctx.now() });
  };
  const watcher = { name: 'watcher', contents: { run: { threadStarted } } };
  await runHeadless(makeRunParts(project, [watcher]), { seed: 1 });

  expect(started).toEqual([
    { id: 1, name: '', stack: 's1', home: 's1', at: 0 },
    { id: 2, name: 'go', stack: 'r1', home: 'r1', at: 1 },
  ]);
});
