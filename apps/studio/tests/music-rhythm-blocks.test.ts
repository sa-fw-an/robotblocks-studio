import { expect, test } from 'vitest';
import { block, noteOf, times } from './music-rhythm-project';
import {
  exactStarts,
  expectExactNotes,
  fieldOf,
  notesPlayed,
  printedTexts,
  runStacks,
} from './music-rhythm-timing';

// Each test is one of "Every music block in 11 has a golden timing test" (12 §8), for the Rhythm palette.

test('golden timing: multiply note value turns 1/4 and 1/2 notes into 1/8 and 1/4, exactly', async () => {
  const { messages } = await runStacks([
    [block('music.multiply-note-value', { factor: '1/2' }, [noteOf('1/4'), noteOf('1/2')])],
  ]);

  expectExactNotes(messages, ['1/8', '1/4']);
});

test('golden timing: a tuplet of 1/4 fits three 1/8 notes in a 1/4, then time carries on exactly', async () => {
  const { messages } = await runStacks([
    [block('music.tuplet', { value: '1/4' }, times(3, noteOf('1/8'))), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/12', '1/12', '1/12', '1/4']);
});

test('golden timing: swing makes long-short pairs that keep the beat', async () => {
  const { messages } = await runStacks([
    [
      block('music.swing', { amount: '1/24', value: '1/8' }, times(4, noteOf('1/8'))),
      noteOf('1/4'),
    ],
  ]);

  expectExactNotes(messages, ['1/6', '1/12', '1/6', '1/12', '1/4']);
});

test('golden timing: rhythm plays 4 notes of 1/8 one after another', async () => {
  const { messages } = await runStacks([[block('music.rhythm', { count: 4, value: '1/8' })]]);

  expectExactNotes(messages, ['1/8', '1/8', '1/8', '1/8']);
});

test('golden timing: skip notes 2 keeps every note in time, and sounds one note, then skips 2, as v3', async () => {
  const { messages, bookings } = await runStacks([
    [block('music.skip-notes', { every: 2 }, times(4, noteOf('1/4')))],
  ]);
  const starts = exactStarts(['1/4', '1/4', '1/4', '1/4']);

  expectExactNotes(messages, ['1/4', '1/4', '1/4', '1/4']);
  expect(bookings.notes.map((booking) => booking.at)).toEqual([starts[0], starts[3]]);
});

test('golden timing: backward plays the notes inside from the bottom up, each at its exact time', async () => {
  const { messages } = await runStacks([
    [block('music.backward', {}, [noteOf('1/4', 'sol'), noteOf('1/8', 'la'), noteOf('1/2', 'ti')])],
  ]);

  expectExactNotes(messages, ['1/2', '1/8', '1/4']);
  expect(notesPlayed(messages)).toMatchObject([
    { pitches: ['ti 4'] },
    { pitches: ['la 4'] },
    { pitches: ['sol 4'] },
  ]);
});

test('golden timing: duplicate plays each note three times in a row', async () => {
  const { messages } = await runStacks([
    [block('music.duplicate', { times: 3 }, [noteOf('1/8'), noteOf('1/4', 'la')])],
  ]);

  expectExactNotes(messages, ['1/8', '1/8', '1/8', '1/4', '1/4', '1/4']);
});

test('duplicate runs a whole repeat again, so sol, la plays sol, la, sol, la twice, as in v3', async () => {
  const { messages } = await runStacks([
    [
      block('music.duplicate', { times: 2 }, [
        block('logic.repeat', { times: 2 }, [noteOf('1/8', 'sol'), noteOf('1/8', 'la')]),
      ]),
    ],
  ]);

  expect(notesPlayed(messages).map((data) => fieldOf(data, 'pitches'))).toEqual([
    ['sol 4'],
    ['la 4'],
    ['sol 4'],
    ['la 4'],
    ['sol 4'],
    ['la 4'],
    ['sol 4'],
    ['la 4'],
  ]);
});

test('duplicate runs a print inside again, each print right after the one it copies', async () => {
  const { messages } = await runStacks([
    [
      block('music.duplicate', { times: 3 }, [
        block('logic.print', { value: 'hi' }),
        block('logic.print', { value: 'bye' }),
      ]),
    ],
  ]);

  expect(printedTexts(messages)).toEqual(['hi', 'hi', 'hi', 'bye', 'bye', 'bye']);
});

test('golden timing: a note in seconds lasts its seconds, and the notes after it start a new stretch', async () => {
  const { messages } = await runStacks([
    [
      block('music.note-seconds', { seconds: 1 }, [block('music.hertz', { hz: 440 })]),
      noteOf('1/4'),
      noteOf('1/4'),
    ],
  ]);
  const [secondsNote, ...after] = notesPlayed(messages);

  expect(secondsNote).toMatchObject({ start: 0, length: 1, noteValue: '0' });
  expect(after.map((data) => fieldOf(data, 'start'))).toEqual(exactStarts(['1/4', '1/4'], 1));
});

test('golden timing: wait beats moves the next note on by exactly that many beats', async () => {
  const { messages } = await runStacks([
    [noteOf('1/4'), block('music.wait-beats', { beats: '3/2' }), noteOf('1/4')],
  ]);
  const [first, second] = exactStarts(['1/4', '3/8', '1/4']).filter((_start, index) => index !== 1);

  expect(notesPlayed(messages)).toMatchObject([
    { start: first, wholeNotesPlayed: '0' },
    { start: second, wholeNotesPlayed: '5/8' },
  ]);
});

test('golden timing: simple tuplet plays 5 notes in a 1/2, then time carries on exactly', async () => {
  const { messages } = await runStacks([
    [block('music.simple-tuplet', { count: 5, value: '1/2' }), noteOf('1/4')],
  ]);

  expectExactNotes(messages, ['1/10', '1/10', '1/10', '1/10', '1/10', '1/4']);
});
