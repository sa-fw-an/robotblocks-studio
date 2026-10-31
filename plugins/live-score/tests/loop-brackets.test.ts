import { makeFraction } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveThread } from '../live-score';
import { FIRST_BAR_COUNT } from '../bars';
import { findLoopBrackets } from '../loop-brackets';
import { timeX } from '../timeline';
import { planTurtleClef } from '../turtle-clef-plan';
import { fakeProgram } from './fake-program';

/** One thing the thread heard, in order: a note of this block (half a second long), or a pass of a loop. */
type Heard = string | { loop: string; pass: number };

function noteOf(block: string, index: number) {
  return {
    thread: 1,
    instrument: '',
    start: index * 0.5,
    length: 0.5,
    wholeNotesPlayed: makeFraction(index, 4),
    noteValue: makeFraction(1, 4),
    block,
    pitches: [],
    drums: [],
    bar: 1,
  };
}

function threadHearing(heard: Heard[]): LiveThread {
  const thread: LiveThread = {
    id: 1,
    name: '',
    stack: 's1',
    notes: [],
    moves: [],
    passes: [],
    bars: FIRST_BAR_COUNT,
  };
  for (const each of heard) {
    if (typeof each === 'string') thread.notes.push(noteOf(each, thread.notes.length));
    else thread.passes.push({ ...each, notesBefore: thread.notes.length, movesBefore: 0 });
  }
  return thread;
}

function bracketsFor(blocks: Record<string, ProjectBlock>, heard: Heard[]) {
  return findLoopBrackets(fakeProgram(blocks).project, threadHearing(heard));
}

const REPEAT_AB = {
  r1: { name: 'logic.repeat', inside: { do: 'a' } },
  a: { name: 'music.note', next: 'b' },
  b: { name: 'music.note' },
};

test('a loop that sent 4 passes gets one bracket of 4 passes, with a divider at each later pass', () => {
  const passes = [1, 2, 3, 4].flatMap((pass) => [{ loop: 'r1', pass }, 'a', 'b']);

  expect(bracketsFor(REPEAT_AB, passes)).toEqual([
    {
      loop: 'r1',
      left: timeX(0),
      right: timeX(4),
      passes: 4,
      dividers: [timeX(1), timeX(2), timeX(3)],
      level: 0,
    },
  ]);
});

test('a loop that ran its mouth once still gets a bracket, of one pass', () => {
  const brackets = bracketsFor(REPEAT_AB, [{ loop: 'r1', pass: 1 }, 'a', 'b']);

  expect(brackets.map(({ passes, dividers }) => [passes, dividers])).toEqual([[1, []]]);
});

test('notes in the mouth of a block that sent no passes get no bracket', () => {
  const blocks = { if1: { name: 'logic.if', inside: { do: 'a' } }, a: { name: 'music.note' } };

  expect(bracketsFor(blocks, ['a', 'a'])).toEqual([]);
});

test('a loop that played no notes or moves gets no bracket', () => {
  expect(
    bracketsFor(REPEAT_AB, [
      { loop: 'r1', pass: 1 },
      { loop: 'r1', pass: 2 },
    ]),
  ).toEqual([]);
});

test('a note after the loop, outside it, is left out of its bracket', () => {
  const blocks = { ...REPEAT_AB, after: { name: 'music.note' } };
  const heard = [{ loop: 'r1', pass: 1 }, 'a', 'b', { loop: 'r1', pass: 2 }, 'a', 'b', 'after'];

  expect(bracketsFor(blocks, heard).map(({ right }) => right)).toEqual([timeX(2)]);
});

test('repeat 2 round repeat 3 shows ×2 one level above two brackets of ×3', () => {
  const blocks = {
    outer: { name: 'logic.repeat', inside: { do: 'a' } },
    a: { name: 'music.note', next: 'inner' },
    inner: { name: 'logic.repeat', inside: { do: 'b' } },
    b: { name: 'music.note' },
  };
  const innerRun = [1, 2, 3].flatMap((pass) => [{ loop: 'inner', pass }, 'b']);
  const outerPass = (pass: number) => [{ loop: 'outer', pass }, 'a', ...innerRun];

  const brackets = bracketsFor(blocks, [...outerPass(1), ...outerPass(2)]);

  expect(brackets.map(({ loop, passes, level }) => [loop, passes, level])).toEqual([
    ['outer', 2, 1],
    ['inner', 3, 0],
    ['inner', 3, 0],
  ]);
});

test('a loop of turtle moves at one moment spans the grace moves where the turtle clef draws them', () => {
  const blocks = {
    r1: { name: 'logic.repeat', inside: { do: 'f' } },
    f: { name: 'turtle.forward', next: 'r' },
    r: { name: 'turtle.right' },
  };
  const thread = threadHearing([]);
  const move = (block: string) => ({ thread: 1, at: 1, block, kind: 'forward' as const });
  for (const pass of [1, 2]) {
    thread.passes.push({ loop: 'r1', pass, notesBefore: 0, movesBefore: thread.moves.length });
    thread.moves.push({ ...move('f'), isPenDown: true }, { ...move('r'), isPenDown: true });
  }
  const places = planTurtleClef(thread.moves).map(({ x }) => x);

  const [bracket] = findLoopBrackets(fakeProgram(blocks).project, thread);

  expect([bracket?.left, bracket?.right, bracket?.dividers]).toEqual([
    places[0],
    places[3],
    [places[2]],
  ]);
});
