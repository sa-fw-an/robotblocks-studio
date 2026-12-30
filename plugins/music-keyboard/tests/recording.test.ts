import { expect, test } from 'vitest';
import { listKeys, pianoKeyOf, semitoneOfComputerKey } from '../key-layout';
import { noteValueText, recordNotes, recordingBlocks, sixteenthsOf } from '../recording';
import { pitchKey } from '../tool-keys';
import { F_MAJOR_KEY } from './pitches-stand-in';

// At 90 beats a minute a quarter note lasts 2/3 of a second.
const QUARTER = 2000 / 3;
const C4 = 48;

function spell(semitones: number) {
  return F_MAJOR_KEY.spellInProjectKey(semitones);
}

test('two octaves of keys from C, with the black keys where a piano has them', () => {
  const keys = listKeys(4);

  expect(keys).toHaveLength(24);
  expect(keys.slice(0, 5).map((key) => key.isBlack)).toEqual([false, true, false, true, false]);
  expect(keys[0]?.semitone).toBe(C4);
});

test('a press of a quarter note at 90 is 4 sixteenths, written as 1/4', () => {
  expect(sixteenthsOf(QUARTER, 90)).toBe(4);
  expect(noteValueText(4)).toBe('1/4');
  expect(noteValueText(6)).toBe('3/8');
});

test('keys pressed within 100 ms are one chord, as long as its longest key', () => {
  const notes = recordNotes(
    [
      { key: pitchKey(C4), start: 0, end: QUARTER / 2 },
      { key: pitchKey(C4 + 4), start: 50, end: QUARTER },
    ],
    90,
  );

  expect(notes).toEqual([{ keys: [pitchKey(C4), pitchKey(C4 + 4)], sixteenths: 4 }]);
});

test('a gap between presses becomes a rest, and a very short press still lasts a sixteenth', () => {
  const notes = recordNotes(
    [
      { key: pitchKey(C4), start: 0, end: 10 },
      { key: pitchKey(C4 + 2), start: 10 + QUARTER, end: 10 + 2 * QUARTER },
    ],
    90,
  );

  expect(notes).toEqual([
    { keys: [pitchKey(C4)], sixteenths: 1 },
    { keys: [], sixteenths: 4 },
    { keys: [pitchKey(C4 + 2)], sixteenths: 4 },
  ]);
});

test('a long pause between presses becomes a whole rest, not a longer one', () => {
  const notes = recordNotes(
    [
      { key: pitchKey(C4), start: 0, end: QUARTER },
      { key: pitchKey(C4 + 2), start: 14 * QUARTER, end: 15 * QUARTER },
    ],
    90,
  );

  expect(notes.map((note) => note.sixteenths)).toEqual([4, 16, 4]);
});

test('a key held on after the next key starts ends where the next key starts, so the next note is not late', () => {
  const notes = recordNotes(
    [
      { key: pitchKey(C4), start: 0, end: QUARTER * 1.5 },
      { key: pitchKey(C4 + 2), start: QUARTER, end: QUARTER * 2 },
    ],
    90,
  );

  expect(notes).toEqual([
    { keys: [pitchKey(C4)], sixteenths: 4 },
    { keys: [pitchKey(C4 + 2)], sixteenths: 4 },
  ]);
});

test('the blocks are set-tempo at the tempo, then a note for each note, with its pitches or a rest', () => {
  const blocks = recordingBlocks(
    [
      { keys: [pitchKey(C4)], sixteenths: 2 },
      { keys: [], sixteenths: 4 },
    ],
    120,
    spell,
    undefined,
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

test('hertz and drum keys write hertz and drum blocks inside their note', () => {
  const blocks = recordingBlocks(
    [
      {
        keys: [
          { kind: 'hertz', hertz: 440 },
          { kind: 'drum', drum: 'snare' },
        ],
        sixteenths: 4,
      },
    ],
    90,
    spell,
    undefined,
  );

  expect(blocks[1]?.inside?.do).toEqual([
    { name: 'music.hertz', slots: { hz: 440 } },
    { name: 'drums.play-drum', slots: { drum: 'snare' } },
  ]);
});

test('the computer keys go by their place among the keys shown: A is the first white key, W the black key after it', () => {
  const keys = [pianoKeyOf(C4 + 7), pianoKeyOf(C4 + 8), pianoKeyOf(C4 + 9)];

  expect(semitoneOfComputerKey('KeyA', keys)).toBe(C4 + 7);
  expect(semitoneOfComputerKey('KeyW', keys)).toBe(C4 + 8);
  expect(semitoneOfComputerKey('KeyS', keys)).toBe(C4 + 9);
  expect(semitoneOfComputerKey('Digit1', keys)).toBeUndefined();
});

test('with an instrument, the notes go inside a set-instrument of it, after set-tempo', () => {
  const blocks = recordingBlocks([{ keys: [], sixteenths: 4 }], 90, spell, 'sound.violin');

  expect(blocks).toEqual([
    { name: 'music.set-tempo', slots: { bpm: 90, 'beat-value': '1/4' } },
    {
      name: 'music.set-instrument',
      slots: { instrument: 'sound.violin' },
      inside: {
        do: [
          { name: 'music.note', slots: { value: '1/4' }, inside: { do: [{ name: 'music.rest' }] } },
        ],
      },
    },
  ]);
});
