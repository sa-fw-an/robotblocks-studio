import type { PlainObject, Project, ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { readSungNotes } from '../sung-notes';

const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

function projectOf(words: Record<string, string>): Project {
  const blocks: Record<string, ProjectBlock> = {};
  for (const [note, value] of Object.entries(words)) {
    blocks[note] = { name: 'music.note', inside: { do: `${note}-words` } };
    blocks[`${note}-words`] = { name: 'logic.print', slots: { value } };
  }
  const stacks = Object.keys(words).map((top) => ({ top, x: 0, y: 0 }));
  return { ...EMPTY_PROJECT, stacks, blocks };
}

const STARTED: SentMessage = {
  name: 'run.threadStarted',
  data: { stack: 's1', name: 'Singer' },
};

function played(block: string, wholeNotesPlayed: string, more: PlainObject = {}): SentMessage {
  const note = {
    thread: 1,
    block,
    start: 2,
    length: 0.5,
    pitches: ['sol 4'],
    drums: [],
    hz: [392],
  };
  return {
    name: 'music.notePlayed',
    data: { ...note, wholeNotesPlayed, noteValue: '1/4', ...more },
  };
}

test('a played note comes with its words, its time and its thread', () => {
  const read = readSungNotes(() => projectOf({ n1: 'sun-' }), FOUR_FOUR);

  expect(read(STARTED)).toBeUndefined();
  expect(read(played('n1', '0/1'))).toEqual({
    thread: 1,
    stack: 's1',
    name: 'Singer',
    block: 'n1',
    at: 2,
    seconds: 0.5,
    isRest: false,
    isBarStart: true,
    lyrics: [{ verse: 1, text: 'sun', syllable: 'begin' }],
    verseCount: 1,
  });
});

test('a note of a muted stack keeps its words, so people can sing them', () => {
  const read = readSungNotes(() => projectOf({ n1: 'sun' }), FOUR_FOUR);
  read(STARTED);

  expect(read(played('n1', '0/1', { isSilent: true }))?.lyrics).toHaveLength(1);
});

test('a rest, and a note with only drums, is sung on no words', () => {
  const read = readSungNotes(() => projectOf({ n1: 'sun' }), FOUR_FOUR);
  read(STARTED);

  const note = read(played('n1', '0/1', { pitches: [], drums: ['drums.snare'] }));

  expect(note).toMatchObject({ isRest: true, lyrics: [], verseCount: 0 });
});

test('bars start again where the meter changes', () => {
  const read = readSungNotes(() => projectOf({}), FOUR_FOUR);
  read(STARTED);
  const isBarStart = (at: string) => read(played('n1', at))?.isBarStart;

  const before = [isBarStart('0/1'), isBarStart('3/4')];
  read({
    name: 'music.meterChanged',
    data: { thread: 1, beatsPerBar: 3, beatValue: '1/4' },
  });

  expect(before).toEqual([true, false]);
  expect([isBarStart('5/4'), isBarStart('3/2'), isBarStart('2/1')]).toEqual([true, false, true]);
});

test('a change from 3/4 to 6/8 starts a new bar, though both bars are as long', () => {
  const read = readSungNotes(() => projectOf({}), FOUR_FOUR);
  const setMeter = (beatsPerBar: number, beatValue: string) =>
    read({ name: 'music.meterChanged', data: { thread: 1, beatsPerBar, beatValue } });
  read(STARTED);
  setMeter(3, '1/4');
  read(played('n1', '0/1'));

  setMeter(6, '1/8');

  expect(read(played('n1', '1/4'))?.isBarStart).toBe(true);
  expect(read(played('n1', '1/1'))?.isBarStart).toBe(true);
});

function projectWithPickup(length: string): Project {
  const pickup = { name: 'music.pickup', slots: { length } };
  return { ...EMPTY_PROJECT, stacks: [{ top: 's1', x: 0, y: 0 }], blocks: { s1: pickup } };
}

test('a pickup longer than a bar is no pickup, so bar 1 starts at the first note', () => {
  const read = readSungNotes(() => projectWithPickup('5/4'), FOUR_FOUR);
  read(STARTED);

  const barStarts = ['0/1', '1/4', '1/1', '5/4'].map((at) => read(played('n1', at))?.isBarStart);

  expect(barStarts).toEqual([true, false, true, false]);
});

test('a pickup is measured in the meter set before the first note', () => {
  const read = readSungNotes(() => projectWithPickup('3/4'), FOUR_FOUR);
  read(STARTED);
  read({ name: 'music.meterChanged', data: { thread: 1, beatsPerBar: 2, beatValue: '1/4' } });

  const barStarts = ['0/1', '1/4', '1/2', '3/4'].map((at) => read(played('n1', at))?.isBarStart);

  expect(barStarts).toEqual([true, false, true, false]);
});

test('words changed while the program runs are the ones on its next notes', () => {
  let project = projectOf({ n1: 'sun' });
  const read = readSungNotes(() => project, FOUR_FOUR);
  read(STARTED);
  read(played('n1', '0/1'));

  project = projectOf({ n1: 'moon' });

  expect(read(played('n1', '1/4'))?.lyrics[0]?.text).toBe('moon');
});

test('a message with fields missing, or of a thread that never started, is no note', () => {
  const read = readSungNotes(() => projectOf({}), FOUR_FOUR);

  expect(read(played('n1', '0/1'))).toBeUndefined();
  read(STARTED);
  expect(read({ name: 'music.notePlayed', data: { thread: 1 } })).toBeUndefined();
});
