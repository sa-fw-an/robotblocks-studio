import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ImportedNote, ImportedSong } from '../../import-song/services';
import { tuneInstruments, tuneSteps } from '../tune-preview';

function note(start: number, length: number, key: number): ImportedNote {
  return { start: makeFraction(start, 4), length: makeFraction(length, 4), key };
}

// Two quarter notes, A then the A an octave up, at 60 quarters a minute, with a second part under the first.
const SONG: ImportedSong = {
  changes: [{ at: makeFraction(0, 1), kind: 'tempo', quartersPerMinute: 60 }],
  parts: [
    { name: '', instrument: '', isDrums: false, notes: [note(0, 1, 69), note(1, 1, 81)] },
    { name: '', instrument: 'sound.flute', isDrums: false, notes: [note(0, 2, 57)] },
  ],
};

test('a tune plays one step each time notes start, each lasting until the next', () => {
  const steps = tuneSteps(SONG);

  expect(steps.map((step) => step.seconds)).toEqual([1, 1]);
  expect(steps[0]?.notes.map((played) => [played.instrument, played.hz, played.length])).toEqual([
    ['sound.piano', 440, 1],
    ['sound.flute', 220, 2],
  ]);
  expect(steps[1]?.notes.map((played) => played.hz)).toEqual([880]);
});

test('a part with no instrument plays on the piano, and each instrument is loaded once', () => {
  expect(tuneInstruments(SONG)).toEqual(['sound.piano', 'sound.flute']);
});
