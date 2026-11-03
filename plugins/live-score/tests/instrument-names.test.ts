import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { instrumentChanges } from '../instrument-names';
import type { LiveNote } from '../live-score';

function noteOn(instrument: string, start: number, pitches = ['C 4']): LiveNote {
  return {
    thread: 1,
    instrument,
    start,
    length: 0.5,
    wholeNotesPlayed: makeFraction(0, 1),
    noteValue: makeFraction(1, 4),
    block: 'n1',
    pitches: pitches.map((text) => ({
      text,
      block: 'p1',
      isHeld: false,
      shift: 0,
      tiedBlocks: [],
    })),
    drums: [],
    shift: 0,
    bar: 1,
  };
}

test('the instrument changes where a pitched note first plays on another one', () => {
  const notes = [
    noteOn('sound.piano', 0),
    noteOn('sound.piano', 0.5),
    noteOn('sound.flute', 1),
    noteOn('sound.piano', 1.5),
  ];

  expect(instrumentChanges(notes)).toEqual([
    { at: 0, instrument: 'sound.piano' },
    { at: 1, instrument: 'sound.flute' },
    { at: 1.5, instrument: 'sound.piano' },
  ]);
});

test('notes with no pitch, or that name no instrument, change nothing', () => {
  const notes = [noteOn('sound.piano', 0), noteOn('sound.flute', 0.5, []), noteOn('', 1)];

  expect(instrumentChanges(notes)).toEqual([{ at: 0, instrument: 'sound.piano' }]);
});
