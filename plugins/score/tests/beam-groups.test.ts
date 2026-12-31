import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { layOutMeasures, scoreMeter } from '../measures';
import type { ScoreEvent } from '../tuplets';

const C4 = { step: 'C', alter: 0, octave: 4 };

function note(top: number, bottom: number): ScoreEvent {
  return { pitches: [C4], drums: [], length: makeFraction(top, bottom) };
}

// How many note heads each beam of the bars may join, one after another; 1 is a head on its own.
function groupsOf(events: ScoreEvent[], beatsPerBar: number, beatBottom: number, beatTop = 1) {
  const meter = scoreMeter({ beatsPerBar, beatValue: makeFraction(beatTop, beatBottom) });
  const groups: number[] = [];
  for (const { canJoinBeam } of layOutMeasures(events, meter, undefined).flatMap(
    (measure) => measure.notes,
  )) {
    if (canJoinBeam === true) groups.push((groups.pop() ?? 0) + 1);
    else groups.push(1);
  }
  return groups;
}

function repeated(count: number, event: ScoreEvent): ScoreEvent[] {
  return Array.from({ length: count }, () => event);
}

test('eighths join by the beat, a compound meter by its dotted beat', () => {
  expect(groupsOf(repeated(6, note(1, 8)), 3, 4)).toEqual([2, 2, 2]);
  expect(groupsOf(repeated(9, note(1, 8)), 9, 8)).toEqual([3, 3, 3]);
  expect(groupsOf(repeated(6, note(1, 8)), 2, 8, 3)).toEqual([3, 3]);
  expect(groupsOf(repeated(12, note(1, 8)), 6, 4)).toEqual([6, 6]);
});

test('beats shorter than a quarter join in twos, with a three in an odd meter', () => {
  expect(groupsOf(repeated(3, note(1, 8)), 3, 8)).toEqual([3]);
  expect(groupsOf(repeated(4, note(1, 8)), 4, 8)).toEqual([2, 2]);
  expect(groupsOf(repeated(5, note(1, 8)), 5, 8)).toEqual([3, 2]);
  expect(groupsOf(repeated(7, note(1, 8)), 7, 8)).toEqual([2, 2, 3]);
  expect(groupsOf(repeated(11, note(1, 16)), 11, 16)).toEqual([2, 2, 2, 2, 3]);
});

test('no beam goes on over a bar line, or to or from a quarter note', () => {
  expect(groupsOf(repeated(4, note(1, 8)), 1, 4)).toEqual([2, 2]);
  expect(groupsOf([note(1, 4), note(1, 8), note(1, 8), note(1, 4)], 3, 8, 2)).toEqual([1, 2, 1]);
});

test('a whole tuplet shares a beam, also across a beat, and a tuplet of one starts its own', () => {
  const fifth = note(1, 10);

  expect(groupsOf(repeated(5, fifth), 4, 4)).toEqual([5]);
  expect(groupsOf([note(1, 8), note(1, 8), note(1, 12)], 4, 4)).toEqual([2, 1]);
});
