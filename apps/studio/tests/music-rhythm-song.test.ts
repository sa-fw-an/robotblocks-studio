import { formatTrace } from '@rbs/engine';
import { expect, test } from 'vitest';
import { musicMessages } from './music-base';
import { block, noteOf, times } from './music-rhythm-project';
import { runStacks } from './music-rhythm-timing';
import { readTestFile } from './test-base';

const TEN_MINUTES = 600;
const LOOPS = 225;
const NOTES_PER_LOOP = 11;

// One whole note made four ways: triplets, quintuplets, a swung pair and a halved 1/2 note.
const ONE_WHOLE_NOTE = [
  block('music.tuplet', { notes: 3, 'in-time-of': 2 }, times(3, noteOf('1/8'))),
  block('music.tuplet', { notes: 5, 'in-time-of': 4 }, times(5, noteOf('1/16', 're'))),
  block('music.swing', { amount: '1/24', value: '1/8' }, times(2, noteOf('1/8', 'mi'))),
  block('music.multiply-note-value', { factor: '1/2' }, [noteOf('1/2', 'fa')]),
];

const RHYTHM_SONG = [
  ...ONE_WHOLE_NOTE,
  block('music.duplicate', { times: 2 }, [noteOf('1/8', 'la')]),
  block('music.backward', {}, [noteOf('1/8', 'do', 5), noteOf('1/4', 'ti')]),
  block('music.skip-notes', { every: 2 }, [block('music.rhythm', { count: 4, value: '1/16' })]),
  block('music.wait-beats', { beats: 1 }),
  block('music.neighbour', { steps: -1, value: '1/16' }, [noteOf('1/2', 'do', 5)]),
  block('music.note-seconds', { seconds: 0.5 }, [block('music.hertz', { hz: 440 })]),
  noteOf('1/4'),
];

test('golden song: every rhythm Holder in one tune matches its trace', async () => {
  const { messages } = await runStacks([RHYTHM_SONG]);

  expect(formatTrace(musicMessages(messages))).toBe(
    readTestFile('music-rhythm-song.trace').trimEnd(),
  );
});

test('a 10-minute song with triplets ends exactly on time', async () => {
  const result = await runStacks([[block('logic.repeat', { times: LOOPS }, ONE_WHOLE_NOTE)]]);
  const notes = result.bookings.notes;
  const last = notes.at(-1);

  expect(notes).toHaveLength(LOOPS * NOTES_PER_LOOP);
  expect(last === undefined ? 0 : last.at + last.length).toBe(TEN_MINUTES);
  expect(result.messages.at(-1)).toMatchObject({ name: 'run.finished', runTime: TEN_MINUTES });
  // Each loop lasts one whole note: 8/3 s at 90 beats per minute.
  expect(
    notes.filter((_booking, index) => index % NOTES_PER_LOOP === 0).map((booking) => booking.at),
  ).toEqual(Array.from({ length: LOOPS }, (_item, loop) => (loop * 8) / 3));
});
