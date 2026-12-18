import type { EditStep, ProgramApi, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

const LIVE = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'live' } },
  },
  ['s1'],
);

const OTHER = makeProject(
  {
    t1: { name: 'test.start', inside: { do: 'b1' } },
    b1: { name: 'test.say', slots: { words: 'one' }, next: 'b2' },
    b2: { name: 'test.say', slots: { words: 'two' }, next: 'b3' },
    b3: { name: 'test.say', slots: { words: 'three' } },
  },
  ['t1'],
);

// A program that holds its own copy of a project and keeps the steps applied to it.
function throwawayProgram(project: Project): ProgramApi & { applied: EditStep[] } {
  const applied: EditStep[] = [];
  return {
    applied,
    read: () => project,
    apply: (step) => applied.push(step),
    findSlotValues: () => [],
  };
}

test('Play with a program runs that project, not the live one', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(LIVE));

  await engine.play(1, { program: throwawayProgram(OTHER) });
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['one', 'two', 'three']);
});

test('the next Play without a program runs the live project again', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(LIVE));
  await engine.play(1, { program: throwawayProgram(OTHER) });
  clock.advance(0);

  await engine.play(1);
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['one', 'two', 'three', 'live']);
});

test('the run pauses before a block in pauseAt, and run.paused names that block', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(OTHER));

  await engine.play(1, { pauseAt: ['b2'] });
  clock.advance(0);

  expect(engine.status()).toBe('paused');
  expect(saidWords(messages)).toEqual(['one']);
  expect(messages.find((message) => message.name === 'run.paused')?.data).toEqual({ block: 'b2' });
});

test('Step runs the paused block only; Resume carries on to the end', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(OTHER));
  await engine.play(1, { pauseAt: ['b2'] });
  clock.advance(0);

  await engine.step(1);
  expect(saidWords(messages)).toEqual(['one', 'two']);

  engine.resume();
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['one', 'two', 'three']);
});

test('a breakpoint block names itself when it pauses the run', async () => {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'a2' } }, a2: { name: 'test.breakpoint' } },
    ['s1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));

  await engine.play(1);
  clock.advance(0);

  expect(messages.find((message) => message.name === 'run.paused')?.data).toEqual({ block: 'a2' });
});

test('a tapped stack of the live project does not join a run of another program', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(LIVE));
  await engine.play(1, { program: throwawayProgram(OTHER), pauseAt: ['b2'] });
  clock.advance(0);

  await engine.clickStack('s1', 1);
  engine.resume();
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['one', 'two', 'three']);
});
