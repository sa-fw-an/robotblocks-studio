import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveThread } from '../live-score';
import { FIRST_BAR_COUNT } from '../bars';
import { findLoopBrackets } from '../loop-brackets';
import { EVEN_TIMELINE, timeX } from '../timeline';
import { planTurtleClef } from '../turtle-clef-plan';

/** One thing the thread heard, in order: a note of this block (half a second long), a pass of a loop, or a loop's end. */
type Heard = string | { loop: string; pass: number } | { ended: string };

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
    shift: 0,
    bar: 1,
  };
}

function emptyThread(): LiveThread {
  const thread = { id: 1, name: '', stack: 's1', notes: [], moves: [], passes: [], loopEnds: [] };
  const meter = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };
  return { ...thread, bars: FIRST_BAR_COUNT, meter };
}

function hear(thread: LiveThread, heard: Heard): void {
  const counts = { notesBefore: thread.notes.length, movesBefore: thread.moves.length };
  if (typeof heard === 'string') {
    thread.notes.push(noteOf(heard, thread.notes.length));
    return;
  }
  if ('ended' in heard) {
    thread.loopEnds.push({ loop: heard.ended, passesBefore: thread.passes.length, ...counts });
    return;
  }
  thread.passes.push({ ...heard, ...counts });
}

function bracketsFor(heard: Heard[]) {
  const thread = emptyThread();
  for (const each of heard) hear(thread, each);
  return findLoopBrackets(thread, EVEN_TIMELINE);
}

function passesOf(loop: string, count: number, played: Heard[]): Heard[] {
  const passes = [...Array(count).keys()].flatMap((index) => [
    { loop, pass: index + 1 },
    ...played,
  ]);
  return [...passes, { ended: loop }];
}

test('a loop that sent 4 passes gets one bracket of 4 passes, with a divider at each later pass', () => {
  expect(bracketsFor(passesOf('r1', 4, ['a', 'b']))).toEqual([
    {
      loop: 'r1',
      left: timeX(EVEN_TIMELINE, 0),
      right: timeX(EVEN_TIMELINE, 4),
      passes: 4,
      dividers: [timeX(EVEN_TIMELINE, 1), timeX(EVEN_TIMELINE, 2), timeX(EVEN_TIMELINE, 3)],
      level: 0,
    },
  ]);
});

test('a loop that ran its mouth once still gets a bracket, of one pass', () => {
  const brackets = bracketsFor(passesOf('r1', 1, ['a', 'b']));

  expect(brackets.map(({ passes, dividers }) => [passes, dividers])).toEqual([[1, []]]);
});

test('notes played with no loop passes around them get no bracket', () => {
  expect(bracketsFor(['a', 'a'])).toEqual([]);
});

test('a loop that played no notes or moves gets no bracket', () => {
  expect(bracketsFor(passesOf('r1', 2, []))).toEqual([]);
});

test('a note after the loop ended is left out of its bracket', () => {
  const brackets = bracketsFor([...passesOf('r1', 2, ['a', 'b']), 'after']);

  expect(brackets.map(({ right }) => right)).toEqual([timeX(EVEN_TIMELINE, 2)]);
});

test('notes an action played, called inside a loop, are in its bracket, and a later call after the loop is not', () => {
  // repeat 2 { do chorus }, then do chorus again: the chorus notes are a and b.
  const brackets = bracketsFor([...passesOf('r1', 2, ['a', 'b']), 'a', 'b']);

  expect(brackets.map(({ left, right, passes }) => [left, right, passes])).toEqual([
    [timeX(EVEN_TIMELINE, 0), timeX(EVEN_TIMELINE, 2), 2],
  ]);
});

test('a loop still playing spans everything since its first pass', () => {
  const brackets = bracketsFor([{ loop: 'r1', pass: 1 }, 'a', { loop: 'r1', pass: 2 }, 'a']);

  expect(brackets.map(({ right, passes }) => [right, passes])).toEqual([
    [timeX(EVEN_TIMELINE, 1), 2],
  ]);
});

test('repeat 2 round repeat 3 shows ×2 one level above two brackets of ×3', () => {
  const outerPass = (pass: number): Heard[] => [
    { loop: 'outer', pass },
    'a',
    ...passesOf('inner', 3, ['b']),
  ];

  const brackets = bracketsFor([...outerPass(1), ...outerPass(2), { ended: 'outer' }]);

  expect(brackets.map(({ loop, passes, level }) => [loop, passes, level])).toEqual([
    ['outer', 2, 1],
    ['inner', 3, 0],
    ['inner', 3, 0],
  ]);
});

test('a loop of turtle moves at one moment spans the grace moves where the turtle clef draws them', () => {
  const thread = emptyThread();
  const move = (block: string) => ({ thread: 1, at: 1, block, kind: 'forward' as const });
  for (const pass of [1, 2]) {
    thread.passes.push({ loop: 'r1', pass, notesBefore: 0, movesBefore: thread.moves.length });
    thread.moves.push({ ...move('f'), isPenDown: true }, { ...move('r'), isPenDown: true });
  }
  const places = planTurtleClef(thread.moves, EVEN_TIMELINE).map(({ x }) => x);

  const [bracket] = findLoopBrackets(thread, EVEN_TIMELINE);

  expect([bracket?.left, bracket?.right, bracket?.dividers]).toEqual([
    places[0],
    places[3],
    [places[2]],
  ]);
});

test('a loop of very many moves still gets its bracket', () => {
  const thread = emptyThread();
  thread.passes.push({ loop: 'r1', pass: 1, notesBefore: 0, movesBefore: 0 });
  for (let index = 0; index < 200_000; index++) {
    const place = { at: index, block: 'f', kind: 'forward' as const };
    thread.moves.push({ ...place, thread: 1, isPenDown: true });
  }

  expect(findLoopBrackets(thread, EVEN_TIMELINE)).toHaveLength(1);
});
