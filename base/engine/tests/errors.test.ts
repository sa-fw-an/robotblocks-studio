import { defineBlock } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import { runHeadless } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

test('an error stops only its own thread; the others keep going', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.fail', next: 'a2' },
      a2: { name: 'test.say', slots: { words: 'never' } },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.wait', slots: { seconds: 1 }, next: 'b2' },
      b2: { name: 'test.say', slots: { words: 'still going' } },
    },
    ['s1', 's2'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toMatchObject([
    {
      thread: 1,
      runTime: 0,
      data: { block: 'a1', code: 'testFailed', params: { why: 'asked to' } },
    },
  ]);
  expect(saidWords(result.messages)).toEqual(['still going']);
});

test('a block that throws is caught and reported as a plugin bug', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'test.crash' } },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toMatchObject([
    { data: { block: 'a1', code: 'pluginBug', params: { detail: 'Error: broken on purpose' } } },
  ]);
});

test('recursion past the depth limit stops only that stack, with a friendly error', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.call', slots: { name: 'down' } },
      d1: { name: 'test.action', slots: { name: 'down' }, inside: { do: 'd2' } },
      d2: { name: 'test.call', slots: { name: 'down' } },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.say', slots: { words: 'unharmed' } },
    },
    ['s1', 'd1', 's2'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });
  const error = result.errors[0];

  expect(error?.data).toMatchObject({ block: 'd2', code: 'tooDeep' });
  expect(error?.data).toHaveProperty('calledFrom.length', 100);
  expect(saidWords(result.messages)).toEqual(['unharmed']);
});

test('calling a stack many times in a row is not calling it too deep', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' } },
      r1: { name: 'test.repeat', slots: { times: 101 }, inside: { do: 'a1' } },
      a1: { name: 'test.call', slots: { name: 'hop' } },
      d1: { name: 'test.action', slots: { name: 'hop' }, inside: { do: 'd2' } },
      d2: { name: 'test.say', slots: { words: 'hop' } },
    },
    ['s1', 'd1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(saidWords(result.messages)).toHaveLength(101);
});

test('running out of stack inside an action call fails as tooDeep', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.call', slots: { name: 'deep' } },
      d1: { name: 'test.action', slots: { name: 'deep' }, inside: { do: 'd2' } },
      d2: { name: 'test.overflow' },
    },
    ['s1', 'd1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ block: 'd2', code: 'tooDeep' });
});

test('a range error outside any action call is still a plugin bug', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'test.overflow' } },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ block: 'a1', code: 'pluginBug' });
});

test('a range error inside an action call that is not about the stack is a plugin bug', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.call', slots: { name: 'bad' } },
      d1: { name: 'test.action', slots: { name: 'bad' }, inside: { do: 'd2' } },
      d2: { name: 'test.badRepeat' },
    },
    ['s1', 'd1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ block: 'd2', code: 'pluginBug' });
});

test('recursion through helper generators and a loop fails as tooDeep, not as a plugin bug', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.callThroughHelpers', slots: { name: 'dive' } },
      d1: { name: 'test.action', slots: { name: 'dive' }, inside: { do: 'd2' } },
      d2: { name: 'test.repeat', slots: { times: 1 }, inside: { do: 'd3' } },
      d3: { name: 'test.callThroughHelpers', slots: { name: 'dive' } },
    },
    ['s1', 'd1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ block: 'd3', code: 'tooDeep' });
});

test('an error inside an action lists the blocks that called it', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.call', slots: { name: 'boom' } },
      d1: { name: 'test.action', slots: { name: 'boom' }, inside: { do: 'd2' } },
      d2: { name: 'test.fail' },
    },
    ['s1', 'd1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { block: 'd2', calledFrom: ['a1'] } }]);
});

test('an error inside a plugged-in Value block marks that Value block', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.say', slots: { words: { block: 'v1' } } },
      v1: { name: 'test.broken' },
    },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { block: 'v1', code: 'brokenValue' } }]);
});

test('a block whose plugin is off fails with a missing plugin error', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'gone.block' } },
    ['s1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toMatchObject([
    { data: { block: 'a1', code: 'missingPlugin', params: { block: 'gone.block' } } },
  ]);
});

test('the same error from the same block counts up instead of being new each time', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.repeat', slots: { times: 3 }, inside: { do: 'a2' } },
      a2: { name: 'test.signal', slots: { name: 'go' }, next: 'a3' },
      a3: { name: 'test.wait', slots: { seconds: 1 } },
      r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
      r2: { name: 'test.fail' },
    },
    ['s1', 'r1'],
  );
  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors.map((error) => error.data)).toMatchObject([
    { count: 1 },
    { count: 2 },
    { count: 3 },
  ]);
});

test('the count of an error starts again at the next Play', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'f1' } }, f1: { name: 'test.fail' } },
    ['s1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));

  for (const seed of [1, 2]) {
    await engine.play(seed);
    clock.advance(0);
  }

  const errors = messages.filter((message) => message.name === 'run.blockFailed');
  expect(errors.map((error) => error.data)).toMatchObject([{ count: 1 }, { count: 1 }]);
});

test("a block that sends another plugin's message goes red and the message is not sent", async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'other.pretend' } },
    ['s1'],
  );
  const pretend = defineBlock({
    name: 'pretend',
    palette: 'other',
    shape: 'command',
    run(ctx) {
      ctx.send('test.said', 'fake');
    },
  });
  const parts = makeRunParts(project, [{ name: 'other', contents: { blocks: [pretend] } }]);
  const result = await runHeadless(parts, { seed: 1 });

  expect(saidWords(result.messages)).toEqual([]);
  expect(result.errors).toMatchObject([{ data: { block: 'a1', code: 'pluginBug' } }]);
});

test('a block that throws has its error, with its trace, shown in the console while developing', async () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a1' } }, a1: { name: 'test.crash' } },
    ['s1'],
  );
  await runHeadless(makeRunParts(project), { seed: 1 });

  const logged: unknown = consoleError.mock.calls[0]?.[1];
  consoleError.mockRestore();
  expect(logged).toBeInstanceOf(Error);
  expect(logged instanceof Error ? logged.stack : '').toContain('broken on purpose');
});
