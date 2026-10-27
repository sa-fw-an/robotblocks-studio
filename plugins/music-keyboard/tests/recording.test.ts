import { expect, test } from 'vitest';
import { keyPitch, keyWords, listKeys, semitoneOfComputerKey } from '../key-layout';
import { noteValueText, recordNotes, recordingBlocks, sixteenthsOf } from '../recording';

// At 90 beats a minute a quarter note lasts 2/3 of a second.
const QUARTER = 2000 / 3;
const C4 = 48;

test('two octaves of keys from C, with the black keys where a piano has them', () => {
  const keys = listKeys(4);

  expect(keys).toHaveLength(24);
  expect(keys.slice(0, 5).map((key) => key.isBlack)).toEqual([false, true, false, true, false]);
  expect(keys[0]?.semitone).toBe(C4);
});

test('keys read in solfège and write as letters', () => {
  expect(keyWords(C4 + 8)).toBe('sol♯ 4');
  expect(keyPitch(C4 + 8)).toEqual({ name: 'G#', octave: 4 });
});

test('the computer keys go by their place: A is the first key shown and W the black key after it', () => {
  expect(semitoneOfComputerKey('KeyA', 4)).toBe(C4);
  expect(semitoneOfComputerKey('KeyW', 4)).toBe(C4 + 1);
  expect(semitoneOfComputerKey('Digit1', 4)).toBeUndefined();
});

test('a press of a quarter note at 90 is 4 sixteenths, written as 1/4', () => {
  expect(sixteenthsOf(QUARTER, 90)).toBe(4);
  expect(noteValueText(4)).toBe('1/4');
  expect(noteValueText(6)).toBe('3/8');
});

test('keys pressed within 100 ms are one chord, as long as its longest key', () => {
  const notes = recordNotes(
    [
      { semitone: C4, start: 0, end: QUARTER / 2 },
      { semitone: C4 + 4, start: 50, end: QUARTER },
    ],
    90,
  );

  expect(notes).toEqual([{ semitones: [C4, C4 + 4], sixteenths: 4 }]);
});

test('a gap between presses becomes a rest, and a very short press still lasts a sixteenth', () => {
  const notes = recordNotes(
    [
      { semitone: C4, start: 0, end: 10 },
      { semitone: C4 + 2, start: 10 + QUARTER, end: 10 + 2 * QUARTER },
    ],
    90,
  );

  expect(notes).toEqual([
    { semitones: [C4], sixteenths: 1 },
    { semitones: [], sixteenths: 4 },
    { semitones: [C4 + 2], sixteenths: 4 },
  ]);
});

test('the blocks are set-tempo at the tempo, then a note for each note, with its pitches or a rest', () => {
  const blocks = recordingBlocks(
    [
      { semitones: [C4], sixteenths: 2 },
      { semitones: [], sixteenths: 4 },
    ],
    120,
  );

  expect(blocks).toEqual([
    { name: 'music.set-tempo', slots: { bpm: 120, 'beat-value': '1/4' } },
    {
      name: 'music.note',
      slots: { value: '1/8' },
      inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } }] },
    },
    { name: 'music.note', slots: { value: '1/4' }, inside: { do: [{ name: 'music.rest' }] } },
  ]);
});
