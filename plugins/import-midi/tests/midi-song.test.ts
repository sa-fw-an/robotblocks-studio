import { fractionToText } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ImportedSong } from '../../import-song/services';
import { readMidiSongs } from '../midi-song';
import type { GeneralMidi } from '../midi-song';
import {
  keySignature,
  midiFile,
  noteOff,
  noteOn,
  program,
  QUARTER,
  tempo,
  ticks,
  trackName,
} from './make-midi';

// The General MIDI tables are import-song's; this stand-in names what it is asked for.
const GENERAL_MIDI: GeneralMidi = {
  instrumentOf: (program) => `program ${String(program)}`,
  drumOf: (key) => `drum key ${String(key)}`,
};

function songOf(bytes: Uint8Array): ImportedSong {
  const read = readMidiSongs(bytes, GENERAL_MIDI);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  const [song] = read.songs;
  if (song === undefined) throw new Error('The file has no song');
  return song.song;
}

// Each note of the first part as "key start length", times in whole notes.
function notesOf(song: ImportedSong): string[] {
  const text = (time: Fraction) => fractionToText(time);
  return (song.parts[0]?.notes ?? []).map(
    (note) => `${String(note.key)} ${text(note.start)} ${text(note.length)}`,
  );
}

test('a file with no tempo, meter or key starts at 120 a minute, in 4/4, in C major', () => {
  const song = songOf(midiFile(0, [[...noteOn(0, 60), ...noteOff(QUARTER, 60)]]));

  expect(song.changes.map((change) => change.kind)).toEqual(['tempo', 'meter', 'key']);
  expect(song.changes[0]).toMatchObject({ quartersPerMinute: 120 });
});

test('the key signature becomes a key: three flats in minor is C minor', () => {
  const song = songOf(
    midiFile(0, [[...keySignature(0, -3, true), ...noteOn(0, 60), ...noteOff(QUARTER, 60)]]),
  );

  expect(song.changes.at(-1)).toMatchObject({ kind: 'key', key: { tonic: 'C', mode: 'minor' } });
});

test('a later tempo is a change at its time in whole notes', () => {
  const events = [...noteOn(0, 60), ...tempo(2 * QUARTER, 1_000_000), ...noteOff(0, 60)];

  expect(songOf(midiFile(0, [events])).changes.at(-1)).toMatchObject({
    kind: 'tempo',
    at: { top: 1, bottom: 2 },
    quartersPerMinute: 60,
  });
});

test('notes played a little early or late go to the nearest 1/16', () => {
  const events = [...noteOn(10, 60), ...noteOff(QUARTER - 25, 60)];

  expect(notesOf(songOf(midiFile(0, [events])))).toEqual(['60 0 1/4']);
});

test('notes exactly on the triplet lines stay triplets: three in a quarter note are 1/12 each', () => {
  const third = QUARTER / 3;
  const events = [60, 62, 64].flatMap((key) => [...noteOn(0, key), ...noteOff(third, key)]);

  expect(notesOf(songOf(midiFile(0, [events])))).toEqual([
    '60 0 1/12',
    '62 1/12 1/12',
    '64 1/6 1/12',
  ]);
});

// Notes one after another, each this many ticks long.
function runOf(lengths: readonly number[]): number[] {
  return lengths.flatMap((length) => [...noteOn(0, 60), ...noteOff(length, 60)]);
}

test('a note shorter than any note value lasts a 1/16 note', () => {
  expect(notesOf(songOf(midiFile(0, [[...noteOn(0, 60), ...noteOff(5, 60)]])))).toEqual([
    '60 0 1/16',
  ]);
});

test('written 1/32 and 1/64 notes keep their lengths', () => {
  const [thirtySecond, sixtyFourth] = [QUARTER / 8, QUARTER / 16];

  const song = songOf(midiFile(0, [runOf([thirtySecond, sixtyFourth, sixtyFourth, QUARTER])]));

  expect(notesOf(song)).toEqual(['60 0 1/32', '60 1/32 1/64', '60 3/64 1/64', '60 1/16 1/4']);
});

test('a triplet of 1/16 notes stays a triplet', () => {
  const sixth = QUARTER / 6;

  expect(notesOf(songOf(midiFile(0, [runOf([sixth, sixth, sixth])])))).toEqual([
    '60 0 1/24',
    '60 1/24 1/24',
    '60 1/12 1/24',
  ]);
});

test('written notes that each end a little early still last to the next note', () => {
  const early = 6;
  const events = [0, early, early].flatMap((wait) => [
    ...noteOn(wait, 60),
    ...noteOff(QUARTER / 8 - early, 60),
  ]);

  const song = songOf(midiFile(0, [events]));

  expect(notesOf(song).slice(0, 2)).toEqual(['60 0 1/32', '60 1/32 1/32']);
});

test('a part played by hand goes to the 1/16 grid, even where one note is near a 1/32 line', () => {
  const quarter = QUARTER;
  const starts = [14, quarter + 62, 2 * quarter - 21, 3 * quarter + 25, 4 * quarter + 18];
  const events = starts.flatMap((start, index) => {
    const before = starts[index - 1];
    return [...noteOn(before === undefined ? start : start - before - 60, 60), ...noteOff(60, 60)];
  });

  const at = notesOf(songOf(midiFile(0, [events]))).map((note) => note.split(' ')[1]);

  expect(at).toEqual(['0', '5/16', '1/2', '3/4', '1']);
});

test('how hard each key is struck becomes its volume, to the nearest 10', () => {
  const events = [127, 64, 61, 1].flatMap((velocity) => [
    ...noteOn(0, 60, 0, velocity),
    ...noteOff(QUARTER, 60),
  ]);

  const [part] = songOf(midiFile(0, [events])).parts;

  expect(part?.notes.map((note) => note.volume)).toEqual([100, 50, 50, 10]);
});

test('a format 0 file is split into a part for each channel, each played by its program', () => {
  const events = [
    ...program(0, 40),
    ...program(1, 73),
    ...noteOn(0, 60, 0),
    ...noteOn(0, 72, 1),
    ...noteOff(QUARTER, 60, 0),
    ...noteOff(0, 72, 1),
  ];

  const song = songOf(midiFile(0, [events]));

  expect(song.parts.map((part) => part.instrument)).toEqual(['program 40', 'program 73']);
});

test('channel 10 is the drum part: each key is played as a drum key', () => {
  const events = [
    ...noteOn(0, 36, 9),
    ...noteOff(60, 36, 9),
    ...noteOn(QUARTER - 60, 38, 9),
    ...noteOff(60, 38, 9),
  ];

  const [drums] = songOf(midiFile(0, [events])).parts;

  expect(drums?.isDrums).toBe(true);
  expect(drums?.notes.map((note) => note.drum)).toEqual(['drum key 36', 'drum key 38']);
});

test('a part takes its track name, and a track with no notes makes no part', () => {
  const song = songOf(
    midiFile(1, [
      [...tempo(0, 500_000)],
      [...trackName('Bass'), ...noteOn(0, 40), ...noteOff(QUARTER, 40)],
    ]),
  );

  expect(song.parts.map((part) => part.name)).toEqual(['Bass']);
});

test("a last chord the track never ends lasts to the track's end", () => {
  const restToTheEnd = ticks(2 * QUARTER);

  const song = songOf(midiFile(0, [noteOn(0, 60)], QUARTER, restToTheEnd));

  expect(notesOf(song)).toEqual(['60 0 1/2']);
});

test('a key struck twice before its first note ends gives two notes, ended in order', () => {
  const events = [
    ...noteOn(0, 60),
    ...noteOn(QUARTER, 60),
    ...noteOff(QUARTER, 60),
    ...noteOff(QUARTER, 60),
  ];

  expect(notesOf(songOf(midiFile(0, [events])))).toEqual(['60 0 1/2', '60 1/4 1/2']);
});

test('a file says that its notes moved when they fall between the lines of the grid', () => {
  const hasMoved = (notesPerQuarter: number) => {
    const ticksEach = QUARTER / notesPerQuarter;
    const events = Array.from({ length: notesPerQuarter }, () => [
      ...noteOn(0, 60),
      ...noteOff(ticksEach, 60),
    ]);
    const read = readMidiSongs(midiFile(0, [events.flat()]), GENERAL_MIDI);
    return 'songs' in read && read.songs[0]?.hasMovedNotes;
  };

  expect([1, 3, 4, 8, 16].map(hasMoved)).toEqual([false, false, false, false, false]);
  expect([5, 32].map(hasMoved)).toEqual([true, true]);
});
