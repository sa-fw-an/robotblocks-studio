import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readNoteStats } from '../note-stats';

const COMMON_TIME = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };

// Only the fields of `music.notePlayed` the statistics read.
function notePlayed(fields: PlainObject): SentMessage {
  return {
    name: 'music.notePlayed',
    data: { pitches: [], drums: [], hz: [], noteValue: '1/4', ...fields },
  };
}

const SOL_4 = notePlayed({ pitches: ['sol 4'], hz: [392] });
const DO_4 = notePlayed({ pitches: ['do 4'], hz: [261.63] });
const SOL_5_AND_SI_FLAT_4 = notePlayed({ pitches: ['sol 5', 'si♭ 4'], hz: [783.99, 466.16] });

test('the lowest and highest notes are found by how high they sounded, and keep their names', () => {
  const stats = readNoteStats([SOL_4, DO_4, SOL_5_AND_SI_FLAT_4], COMMON_TIME);

  expect(stats.lowest).toEqual({ text: 'do 4', hz: 261.63 });
  expect(stats.highest).toEqual({ text: 'sol 5', hz: 783.99 });
});

test('a chord counts as one note, and each name shows once, in the order first played', () => {
  const stats = readNoteStats([SOL_4, DO_4, SOL_5_AND_SI_FLAT_4], COMMON_TIME);

  expect(stats.noteCount).toBe(3);
  expect(stats.noteNames).toEqual(['sol', 'do', 'si♭']);
});

test('a pitch given in hertz counts as a note but has no name', () => {
  const stats = readNoteStats([notePlayed({ pitches: ['440 Hz'], hz: [440] })], COMMON_TIME);

  expect(stats.noteCount).toBe(1);
  expect(stats.noteNames).toEqual([]);
});

test('each drum in a note is one drum hit, and a drum alone is not a pitched note', () => {
  const stats = readNoteStats(
    [notePlayed({ drums: ['kick drum', 'hi-hat'] }), notePlayed({ drums: ['snare drum'] })],
    COMMON_TIME,
  );

  expect(stats.drumHits).toBe(3);
  expect(stats.noteCount).toBe(0);
});

test('notes of 1/12 are in triplets and notes of 1/20 in quintuplets', () => {
  const stats = readNoteStats(
    [
      notePlayed({ pitches: ['do 4'], hz: [261.63], noteValue: '1/12' }),
      notePlayed({ drums: ['snare drum'], noteValue: '1/12' }),
      notePlayed({ pitches: ['re 4'], hz: [293.66], noteValue: '1/20' }),
      notePlayed({ pitches: ['mi 4'], hz: [329.63], noteValue: '3/8' }),
    ],
    COMMON_TIME,
  );

  expect(stats.tripletCount).toBe(2);
  expect(stats.quintupletCount).toBe(1);
});

test('a note nobody heard, from a muted stack, is not counted at all', () => {
  const muted = { isSilent: true, thread: 't1', noteValue: '3/16' };
  const meter = { beatsPerBar: 6, beatValue: { top: 1, bottom: 8 } };
  const stats = readNoteStats(
    [
      notePlayed({ ...muted, pitches: ['do 2'], hz: [65.41], wholeNotesPlayed: '0' }),
      notePlayed({ ...muted, drums: ['kick drum'], wholeNotesPlayed: '3/16' }),
      notePlayed({ ...muted, wholeNotesPlayed: '3/8' }),
      SOL_4,
    ],
    meter,
  );

  expect(stats).toMatchObject({ noteCount: 1, drumHits: 0, restCount: 0, dupletCount: 0 });
  expect(stats.lowest?.text).toBe('sol 4');
});

test('a run with no notes has nothing to show', () => {
  const stats = readNoteStats([{ name: 'run.started', data: {} }], COMMON_TIME);

  expect(stats).toEqual({
    noteCount: 0,
    lowest: undefined,
    highest: undefined,
    noteNames: [],
    restCount: 0,
    dupletCount: 0,
    tripletCount: 0,
    quintupletCount: 0,
    drumHits: 0,
  });
});

test('a note with no pitch and no drum is a rest, in no tuplet', () => {
  const stats = readNoteStats([notePlayed({ noteValue: '1/12' })], COMMON_TIME);

  expect(stats.restCount).toBe(1);
  expect(stats.noteCount).toBe(0);
  expect(stats.tripletCount).toBe(0);
});
