import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

// Each test edits its own copy of the project, the way the Program would.
function editable(start: Project): { read: () => Project; set: (next: Project) => void } {
  let project = start;
  return {
    read: () => project,
    set: (next) => {
      project = next;
    },
  };
}

function withBlocks(project: Project, blocks: Record<string, ProjectBlock>): Project {
  return { ...project, blocks: { ...project.blocks, ...blocks } };
}

function withoutBlock(project: Project, id: string): Project {
  const blocks = Object.fromEntries(Object.entries(project.blocks).filter(([key]) => key !== id));
  return { ...project, blocks, stacks: project.stacks.filter((stack) => stack.top !== id) };
}

const waiting = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 1 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);

test('deleting the block a thread is running ends that thread quietly', async () => {
  const program = editable(waiting);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  const removed = withoutBlock(program.read(), 'a2');
  program.set(withBlocks(removed, { a1: { name: 'test.say', next: 'a3' } }));
  engine.checkRunningBlocks();
  clock.advance(2);

  expect(saidWords(messages)).toEqual(['a']);
  expect(messages.filter((message) => message.name === 'run.blockFailed')).toEqual([]);
  expect(messages).toContainEqual(expect.objectContaining({ name: 'run.threadEnded', thread: 1 }));
});

test('deleting the Start block of a running thread ends that thread', async () => {
  const program = editable(waiting);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  program.set(withoutBlock(program.read(), 's1'));
  engine.checkRunningBlocks();
  clock.advance(2);

  expect(saidWords(messages)).toEqual(['a']);
});

test('an edit that keeps the running block in its stack leaves the thread running', async () => {
  const program = editable(waiting);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  program.set(
    withBlocks(program.read(), { a1: { name: 'test.say', slots: { words: 'new' }, next: 'a2' } }),
  );
  engine.checkRunningBlocks();
  clock.advance(1);

  expect(saidWords(messages)).toEqual(['a', 'b']);
});

test('a changed slot value is used the next time that block runs', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.repeat', slots: { times: 2 }, inside: { do: 'a2' } },
      a2: { name: 'test.say', slots: { words: 'old' }, next: 'a3' },
      a3: { name: 'test.wait', slots: { seconds: 1 } },
    },
    ['s1'],
  );
  const program = editable(project);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  program.set(
    withBlocks(program.read(), { a2: { name: 'test.say', slots: { words: 'new' }, next: 'a3' } }),
  );
  clock.advance(1);

  expect(saidWords(messages)).toEqual(['old', 'new']);
});

test('blocks added below a running block run when the thread gets there', async () => {
  const program = editable(waiting);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  program.set(
    withBlocks(program.read(), {
      a3: { name: 'test.say', slots: { words: 'b' }, next: 'a4' },
      a4: { name: 'test.say', slots: { words: 'added' } },
    }),
  );
  clock.advance(1);

  expect(saidWords(messages)).toEqual(['a', 'b', 'added']);
});

const signalLater = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.wait', slots: { seconds: 1 }, next: 'a2' },
    a2: { name: 'test.signal', slots: { name: 'go' } },
  },
  ['s1'],
);

test('a trigger stack added during a run answers straight away', async () => {
  const program = editable(signalLater);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  const added = withBlocks(program.read(), {
    r1: { name: 'test.receive', slots: { name: 'go' }, inside: { do: 'r2' } },
    r2: { name: 'test.say', slots: { words: 'heard' } },
  });
  program.set({ ...added, stacks: [...added.stacks, { top: 'r1', x: 0, y: 0 }] });
  clock.advance(1);

  expect(saidWords(messages)).toEqual(['heard']);
});

test('a Start stack added during a run does not start until the next Play', async () => {
  const program = editable(signalLater);
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(program.read));
  await engine.play(1);
  clock.advance(0);
  const added = withBlocks(program.read(), {
    p1: { name: 'test.start', inside: { do: 'p2' } },
    p2: { name: 'test.say', slots: { words: 'late start' } },
  });
  program.set({ ...added, stacks: [...added.stacks, { top: 'p1', x: 0, y: 0 }] });
  clock.advance(0.5);
  expect(saidWords(messages)).toEqual([]);

  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['late start']);
});
