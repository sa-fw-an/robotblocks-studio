import { makeFraction } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveThread } from '../live-score';
import { FIRST_BAR_COUNT } from '../bars';
import { findLoopBrackets } from '../loop-brackets';
import { fakeProgram } from './fake-program';

function threadPlaying(blocks: string[]): LiveThread {
  const notes = blocks.map((block, index) => ({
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
  }));
  return { id: 1, name: '', stack: 's1', notes, moves: [], bars: FIRST_BAR_COUNT };
}

function bracketsFor(blocks: Record<string, ProjectBlock>, played: string[]) {
  return findLoopBrackets(fakeProgram(blocks).project, threadPlaying(played));
}

test('notes in a mouth that played 4 times get one bracket of 4 passes, with a start for each later pass', () => {
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'r1' } },
    r1: { name: 'logic.repeat', inside: { do: 'a' } },
    a: { name: 'music.note', next: 'b' },
    b: { name: 'music.note' },
  };

  const brackets = bracketsFor(blocks, ['a', 'b', 'a', 'b', 'a', 'b', 'a', 'b']);

  expect(brackets).toEqual([
    { loop: 'r1', start: 0, end: 4, passes: 4, passStarts: [1, 2, 3], level: 0 },
  ]);
});

test('a block whose mouth ran its notes once gets no bracket', () => {
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'a' } },
    a: { name: 'music.note', next: 'b' },
    b: { name: 'music.note' },
  };

  expect(bracketsFor(blocks, ['a', 'b'])).toEqual([]);
});

test('nested loops stack, the outer one higher', () => {
  const blocks = {
    outer: { name: 'logic.repeat', inside: { do: 'a' } },
    a: { name: 'music.note', next: 'inner' },
    inner: { name: 'logic.repeat', inside: { do: 'b' } },
    b: { name: 'music.note' },
  };

  const brackets = bracketsFor(blocks, ['a', 'b', 'b', 'b', 'a', 'b', 'b', 'b']);

  expect(brackets.map(({ loop, passes, level }) => [loop, passes, level])).toEqual([
    ['outer', 2, 1],
    ['inner', 3, 0],
    ['inner', 3, 0],
  ]);
});

test("the thread's own Start block is never a loop, even round all of a loop's notes", () => {
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'r1' } },
    r1: { name: 'logic.repeat', inside: { do: 'a' } },
    a: { name: 'music.note' },
  };

  expect(bracketsFor(blocks, ['a', 'a']).map(({ loop }) => loop)).toEqual(['r1']);
});

test('a move at the moment a loop starts, from outside it, does not split the loop', () => {
  const blocks = {
    r1: { name: 'logic.repeat', inside: { do: 'a' } },
    a: { name: 'music.note' },
  };
  const thread = threadPlaying(['a', 'a']);
  thread.moves = [
    { thread: 1, at: 0, block: 'outside', kind: 'forward', amount: 10, isPenDown: true },
  ];

  const brackets = findLoopBrackets(fakeProgram(blocks).project, thread);

  expect(brackets.map(({ loop, passes }) => [loop, passes])).toEqual([['r1', 2]]);
});
