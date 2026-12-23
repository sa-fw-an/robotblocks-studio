import { makeFraction } from '@rbs/plugin-api';
import type { AnySlotValues, BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import defineMode from '../blocks/define-mode';
import multiplyNoteValue from '../blocks/multiply-note-value';
import note from '../blocks/note';
import noteSeconds from '../blocks/note-seconds';
import pitch from '../blocks/pitch';
import setTempo from '../blocks/set-tempo';
import skipNotes from '../blocks/skip-notes';
import swing from '../blocks/swing';
import tie from '../blocks/tie';
import tuplet from '../blocks/tuplet';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const PITCH_OF_SOL = mouthOf([pitch, { pitch: SOL_4 }]);
// At the default 90 beats per minute a whole note lasts 8/3 s.
const SECONDS_PER_WHOLE_NOTE = 8 / 3;

function notesPlayed(world: FakeWorld) {
  return world.sent.filter((sent) => sent.name === 'music.notePlayed').map((sent) => sent.data);
}

function noteValues(world: FakeWorld) {
  return notesPlayed(world).map((data) =>
    typeof data === 'object' && data !== null && 'noteValue' in data ? data.noteValue : null,
  );
}

function notesOfSol(count: number, value: string) {
  const notes = Array.from({ length: count }, (): [BlockDefinition, AnySlotValues] => [
    note,
    { value },
  ]);
  return [mouthOf(...notes), ...notes.map(() => PITCH_OF_SOL)];
}

test('multiply note value multiplies each note inside exactly: 1/2 turns a 1/4 note into 1/8', () => {
  const world = makeFakeWorld({ mouths: notesOfSol(1, '1/4') });

  runBlock(multiplyNoteValue, world, { factor: makeFraction(1, 2) });

  expect(noteValues(world)).toEqual(['1/8']);
  expect(world.now).toBe(SECONDS_PER_WHOLE_NOTE / 8);
});

test('a tuplet fits all the notes inside into its one value: three 1/8 notes in a 1/4', () => {
  const world = makeFakeWorld({ mouths: notesOfSol(3, '1/8') });

  runBlock(tuplet, world, { value: '1/4' });

  expect(noteValues(world)).toEqual(['1/12', '1/12', '1/12']);
  expect(world.now).toBe(SECONDS_PER_WHOLE_NOTE / 4);
});

test('each note keeps its share of a tuplet: a 1/4 and a 1/8 in a 1/2 take 1/3 and 1/6', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/8' }]),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(tuplet, world, { value: '1/2' });

  expect(noteValues(world)).toEqual(['1/3', '1/6']);
  expect(world.sound.notes.map((booking) => booking.at)).toEqual([0, SECONDS_PER_WHOLE_NOTE / 3]);
  expect(world.now).toBe(SECONDS_PER_WHOLE_NOTE / 2);
});

test('a tempo change inside a tuplet counts from its place: a 1/4 at 60, then one at 120, in a 1/2', () => {
  const world = makeFakeWorld({
    settings: { tempo: 60 },
    mouths: [
      mouthOf(
        [note, { value: '1/4' }],
        [setTempo, { bpm: 120, 'beat-value': '1/4' }],
        [note, { value: '1/4' }],
      ),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(tuplet, world, { value: '1/2' });

  expect(world.sound.notes).toMatchObject([
    { at: 0, length: 1 },
    { at: 1, length: 0.5 },
  ]);
  expect(world.now).toBe(1.5);
});

test('a note-seconds inside a tuplet keeps its seconds, and the notes around it stay back to back', () => {
  const world = makeFakeWorld({
    settings: { tempo: 60 },
    mouths: [
      mouthOf([note, { value: '1/4' }], [noteSeconds, { seconds: 3 }], [note, { value: '1/4' }]),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(tuplet, world, { value: '1/4' });

  expect(world.sound.notes).toMatchObject([
    { at: 0, length: 0.5 },
    { at: 0.5, length: 3 },
    { at: 3.5, length: 0.5 },
  ]);
});

test('a tie inside a tuplet joins its notes: two 1/4 sol in a 1/2 tuplet book one note', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([tie, {}]), ...notesOfSol(2, '1/4')],
  });

  runBlock(tuplet, world, { value: '1/2' });

  expect(world.sound.notes).toHaveLength(1);
  expect(noteValues(world)).toEqual(['1/2']);
});

test('swing makes the first note of each pair longer and the second shorter, keeping the pair exact', () => {
  const world = makeFakeWorld({ mouths: notesOfSol(4, '1/8') });

  runBlock(swing, world, { amount: '1/24', value: '1/8' });

  expect(noteValues(world)).toEqual(['1/6', '1/12', '1/6', '1/12']);
  expect(world.now).toBe(SECONDS_PER_WHOLE_NOTE / 2);
});

test('swing by as much as its note value or more stops the thread with an error', () => {
  const world = makeFakeWorld({ mouths: notesOfSol(2, '1/8') });

  expect(() => runBlock(swing, world, { amount: '1/8', value: '1/8' })).toThrow('swingTooLong');
  expect(() => runBlock(swing, world, { amount: '1/4', value: '1/8' })).toThrow('swingTooLong');
  expect(noteValues(world)).toEqual([]);
});

test('swing leaves notes of other values alone, and they do not break the pair', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/8' }], [note, { value: '1/4' }], [note, { value: '1/8' }]),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(swing, world, { amount: '1/24', value: '1/8' });

  expect(noteValues(world)).toEqual(['1/6', '1/4', '1/12']);
});

test('a define-mode inside swing does not start the pairs again', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/8' }], [defineMode, { name: 'custom' }], [note, { value: '1/8' }]),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(swing, world, { amount: '1/24', value: '1/8' });

  expect(noteValues(world)).toEqual(['1/6', '1/12']);
});

test('skip notes 2 plays one note, then 2 quiet ones that keep their time', () => {
  const world = makeFakeWorld({ mouths: notesOfSol(4, '1/4') });

  runBlock(skipNotes, world, { every: 2 });

  expect(notesPlayed(world)).toMatchObject([
    { pitches: ['sol 4'] },
    { pitches: [] },
    { pitches: [] },
    { pitches: ['sol 4'] },
  ]);
  expect(world.sound.notes.map((booking) => booking.at)).toEqual([
    0,
    (SECONDS_PER_WHOLE_NOTE * 3) / 4,
  ]);
  expect(world.now).toBe(SECONDS_PER_WHOLE_NOTE);
});

test('skip notes inside skip notes adds up: 1 and 1 plays 1 of every 3', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([skipNotes, { every: 1 }]), ...notesOfSol(3, '1/4')],
  });

  runBlock(skipNotes, world, { every: 1 });

  expect(notesPlayed(world)).toMatchObject([
    { pitches: ['sol 4'] },
    { pitches: [] },
    { pitches: [] },
  ]);
});
