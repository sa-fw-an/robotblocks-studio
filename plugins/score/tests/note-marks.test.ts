import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { marksOf } from '../note-marks';
import type { PlayedNote } from '../played-notes';

function played(extra: Partial<PlayedNote> = {}): PlayedNote {
  return {
    pitches: [{ text: 'sol 4', hz: 392, isHeld: false }],
    drums: [],
    start: makeFraction(0, 1),
    value: makeFraction(1, 4),
    at: 0,
    seconds: 0.5,
    isAccented: false,
    volume: 50,
    ...extra,
  };
}

test('notes at the starting volume get no dynamic; a louder one gets its mark, once', () => {
  const marks = marksOf([played(), played({ volume: 80 }), played({ volume: 80 })]);

  expect(marks).toEqual([undefined, { dynamic: 'ff' }, undefined]);
});

test('the volume range is cut into eight marks, ppp to fff', () => {
  const marks = marksOf([0, 20, 99].map((volume) => played({ volume })));

  expect(marks.map((mark) => mark?.dynamic)).toEqual(['ppp', 'pp', 'fff']);
});

test('a slur runs from its first note to its last; one slurred note alone gets none', () => {
  const slurred = played({ articulation: 'slur' });

  expect(marksOf([slurred, slurred, slurred])).toEqual([
    { slur: 'start' },
    undefined,
    { slur: 'end' },
  ]);
  expect(marksOf([played(), slurred, played()])).toEqual([undefined, undefined, undefined]);
});

test('notes in a crescendo get a hairpin, not a dynamic for each louder note', () => {
  const marks = marksOf([
    played({ hairpin: 'crescendo', volume: 55 }),
    played({ hairpin: 'crescendo', volume: 90 }),
  ]);

  expect(marks).toEqual([{ hairpinStart: 'crescendo' }, { hairpinEnd: 'crescendo' }]);
});

test('a note with only drums is a rest on the pitch staff, so it gets no marks', () => {
  const drumOnly = played({ pitches: [], drums: ['drums.snare'], isAccented: true });

  expect(marksOf([played(), { ...drumOnly, articulation: 'staccato' }])).toEqual([
    undefined,
    undefined,
  ]);
});

test('a slur runs over a note with only drums, from pitch to pitch', () => {
  const slurred = played({ articulation: 'slur' });
  const drumOnly = { ...slurred, pitches: [], drums: ['drums.snare'] };

  expect(marksOf([slurred, drumOnly])).toEqual([undefined, undefined]);
  expect(marksOf([slurred, drumOnly, slurred])).toEqual([
    { slur: 'start' },
    undefined,
    { slur: 'end' },
  ]);
});
