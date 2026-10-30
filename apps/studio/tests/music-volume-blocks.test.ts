import { expect, test } from 'vitest';
import { block, noteOf, printOf, times, withPlug } from './music-rhythm-project';
import {
  exactStarts,
  expectExactNotes,
  printedTexts,
  printTimes,
  runStacks,
} from './music-rhythm-timing';

// Each test is one of "Every music block in 11 has a golden timing test" (12 §8), for the Volume
// palette; none of them may move a note.

test('golden timing: accent keeps every note in time and makes the notes inside 25% louder', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.accent', { change: 25 }, [noteOf('1/4'), noteOf('1/8')]), noteOf('1/8')],
  ]);

  expectExactNotes(messages, ['1/4', '1/8', '1/8']);
  expect(bookings.notes.map((booking) => booking.volume)).toEqual([62.5, 62.5, 50]);
});

test('golden timing: set pan keeps every note in time and pans the notes after it', async () => {
  const { messages, bookings } = await runStacks([
    [noteOf('1/4'), block('music.set-pan', { pan: -50 }), ...times(2, noteOf('1/8'))],
  ]);

  expectExactNotes(messages, ['1/4', '1/8', '1/8']);
  expect(bookings.notes.map((booking) => booking.pan)).toEqual([undefined, -50, -50]);
});

test('golden timing: set instrument volume keeps every note in time and changes only that instrument', async () => {
  const { messages, bookings } = await runStacks([
    [
      block('music.set-instrument', { instrument: 'sound.piano' }, [
        block('music.set-instrument-volume', { instrument: 'sound.piano', volume: 80 }),
        noteOf('1/4'),
      ]),
      noteOf('1/4'),
    ],
  ]);

  expectExactNotes(messages, ['1/4', '1/4']);
  expect(bookings.notes.map((booking) => booking.volume)).toEqual([80, 50]);
});

test('golden timing: volume reads the master volume at the exact time of the note after', async () => {
  const { messages } = await runStacks([
    [block('music.set-master-volume', { volume: 70 }), noteOf('1/4'), printOf('music.volume')],
  ]);

  expect(printedTexts(messages)).toEqual(['70']);
  expect(printTimes(messages)).toEqual(exactStarts(['1/4', '1/4']).slice(1));
});

test('golden timing: instrument volume reads its own volume at the exact time of the note after', async () => {
  const readVolume = block('music.instrument-volume', { instrument: 'sound.piano' });
  const { messages } = await runStacks([
    [
      block('music.set-instrument-volume', { instrument: 'sound.piano', volume: 80 }),
      noteOf('1/8'),
      withPlug(block('logic.print'), 'value', readVolume),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['80']);
  expect(printTimes(messages)).toEqual(exactStarts(['1/8', '1/8']).slice(1));
});
