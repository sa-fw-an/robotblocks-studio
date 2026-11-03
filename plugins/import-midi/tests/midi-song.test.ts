import { fractionToText } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ImportedSong } from '../../import-song/services';
import { midiSong } from '../midi-song';
import type { GeneralMidi } from '../midi-song';
import { readMidi } from '../read-midi';
import {
  keySignature,
  midiFile,
  noteOff,
  noteOn,
  program,
  QUARTER,
  tempo,
  trackName,
} from './make-midi';

// The General MIDI tables are import-song's; this stand-in names what it is asked for.
const GENERAL_MIDI: GeneralMidi = {
  instrumentOf: (program) => `program ${String(program)}`,
  drumOf: (key) => `drum key ${String(key)}`,
};

function songOf(bytes: Uint8Array): ImportedSong {
  const read = readMidi(bytes);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  return midiSong(read.file, GENERAL_MIDI);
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

test('a very short note lasts at least a 1/16 note', () => {
  expect(notesOf(songOf(midiFile(0, [[...noteOn(0, 60), ...noteOff(5, 60)]])))).toEqual([
    '60 0 1/16',
  ]);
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

test('a key struck twice before its first note ends gives two notes, ended in order', () => {
  const events = [
    ...noteOn(0, 60),
    ...noteOn(QUARTER, 60),
    ...noteOff(QUARTER, 60),
    ...noteOff(QUARTER, 60),
  ];

  expect(notesOf(songOf(midiFile(0, [events])))).toEqual(['60 0 1/2', '60 1/4 1/2']);
});
