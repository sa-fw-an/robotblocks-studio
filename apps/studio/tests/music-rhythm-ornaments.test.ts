import { expect, test } from 'vitest';
import { block, noteOf, times, withPlug } from './music-rhythm-project';
import { expectExactNotes, runStacks } from './music-rhythm-timing';

// Each test is one of "Every music block in 11 has a golden timing test" (12 §8), for the Ornament palette.

// At 90 beats per minute: a 1/16 note lasts 1/6 s, a 1/32 note 1/12 s and a 1/4 note 2/3 s.
const SIXTEENTH_SECONDS = 1 / 6;
const THIRTY_SECOND_SECONDS = 1 / 12;
const QUARTER_SECONDS = 2 / 3;

test('golden timing: neighbour plays a 1/4 note as one note in three parts, 1/16, 1/16 and 1/8, then time carries on', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.neighbour', { steps: 1, value: '1/16' }, [noteOf('1/4')]), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
  expect(bookings.notes.map((booking) => booking.at)).toEqual([
    0,
    SIXTEENTH_SECONDS,
    SIXTEENTH_SECONDS * 2,
    QUARTER_SECONDS,
  ]);
});

test('golden timing: semitone neighbour keeps every note in time', async () => {
  const { messages } = await runStacks([
    [
      block('music.semitone-neighbour', { steps: 1, value: '1/16' }, [noteOf('1/4')]),
      noteOf('1/4'),
    ],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
});

test('golden timing: glide keeps every note in time, and each later note slides for 1/16', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.glide', { length: '1/16' }, [noteOf('1/4'), noteOf('1/4', 'la')])],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
  expect(bookings.notes.map((booking) => booking.glide?.seconds)).toEqual([
    undefined,
    SIXTEENTH_SECONDS,
  ]);
});

test('golden timing: staccato sounds each note for 1/32 and keeps the note starts exact', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.staccato', { length: '1/32' }, times(2, noteOf('1/4')))],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
  expect(bookings.notes.map((booking) => booking.length)).toEqual([
    THIRTY_SECOND_SECONDS,
    THIRTY_SECOND_SECONDS,
  ]);
});

test('golden timing: slur sounds each note 1/16 longer and keeps the note starts exact', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.slur', { length: '1/16' }, times(2, noteOf('1/4')))],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
  expect(bookings.notes[0]?.length).toBe(QUARTER_SECONDS + SIXTEENTH_SECONDS);
});

// v3 gives a factor as 1 over the length, so 1 ÷ factor is the length again.
function oneOver(valueBlock: string) {
  return withPlug(block('logic.divide', { left: 1 }), 'right', block(valueBlock));
}

test('golden timing: a note of 1 over the staccato factor lasts exactly the staccato length', async () => {
  const note = withPlug(noteOf('1/4'), 'value', oneOver('music.staccato-factor'));
  const { messages } = await runStacks([
    [block('music.staccato', { length: '1/8' }, [note]), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/8', '1/4']);
});

test('golden timing: a note of 1 over the slur factor lasts exactly the slur length', async () => {
  const note = withPlug(noteOf('1/4'), 'value', oneOver('music.slur-factor'));
  const { messages } = await runStacks([
    [block('music.slur', { length: '1/16' }, [note]), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/16', '1/4']);
});
