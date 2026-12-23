import { expect, test } from 'vitest';
import { readMidi } from '../read-midi';
import type { MidiFile } from '../read-midi';
import {
  keySignature,
  meter,
  midiFile,
  noteOff,
  noteOn,
  QUARTER,
  tempo,
  trackName,
  ticks,
} from './make-midi';

function readFile(bytes: Uint8Array): MidiFile {
  const read = readMidi(bytes);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  return read.file;
}

test('a format 0 file gives its one track, with ticks counted from the start', () => {
  const file = readFile(midiFile(0, [[...noteOn(0, 60), ...noteOff(QUARTER, 60)]]));

  expect(file.ticksPerQuarter).toBe(QUARTER);
  expect(file.tracks).toEqual([
    [
      { kind: 'note', tick: 0, channel: 0, key: 60, velocity: 100 },
      { kind: 'note', tick: QUARTER, channel: 0, key: 60, velocity: 0 },
      { kind: 'end', tick: QUARTER },
    ],
  ]);
});

test('a format 1 file gives each of its tracks', () => {
  const file = readFile(
    midiFile(1, [[...tempo(0, 500_000)], [...noteOn(0, 60), ...noteOff(QUARTER, 60)]]),
  );

  expect(file.tracks).toHaveLength(2);
  expect(file.tracks[0]).toEqual([
    { kind: 'tempo', tick: 0, microsecondsPerQuarter: 500_000 },
    { kind: 'end', tick: 0 },
  ]);
});

test('an event without a status byte repeats the last one (running status)', () => {
  const events = [...noteOn(0, 60), ...ticks(QUARTER), 64, 100];

  expect(readFile(midiFile(0, [events])).tracks[0]?.[1]).toEqual({
    kind: 'note',
    tick: QUARTER,
    channel: 0,
    key: 64,
    velocity: 100,
  });
});

test('a note on with velocity 0 is a note off', () => {
  const events = [...noteOn(0, 60), ...ticks(QUARTER), 0x90, 60, 0];

  expect(readFile(midiFile(0, [events])).tracks[0]?.[1]).toMatchObject({ velocity: 0 });
});

test('the tempo, meter, key and track name are read from their meta events', () => {
  const events = [
    ...trackName('Flute'),
    ...tempo(0, 600_000),
    ...meter(0, 6, 3),
    ...keySignature(0, -3, true),
  ];

  expect(readFile(midiFile(0, [events])).tracks[0]).toEqual([
    { kind: 'name', tick: 0, text: 'Flute' },
    { kind: 'tempo', tick: 0, microsecondsPerQuarter: 600_000 },
    { kind: 'meter', tick: 0, numerator: 6, denominator: 8 },
    { kind: 'key', tick: 0, sharps: -3, isMinor: true },
    { kind: 'end', tick: 0 },
  ]);
});

test('controllers and pitch bend are read past and left out', () => {
  const events = [0, 0xb0, 7, 100, 0, 0xe0, 0, 64, ...noteOn(0, 60)];

  const kinds = readFile(midiFile(0, [events])).tracks[0]?.map((event) => event.kind);
  expect(kinds).toEqual(['note', 'end']);
});

test('a file that is not MIDI says so', () => {
  expect(readMidi(new TextEncoder().encode('Hello, this is text'))).toEqual({ problem: 'notMidi' });
});

test('a file cut short is broken, not a crash', () => {
  const whole = midiFile(0, [[...noteOn(0, 60), ...noteOff(QUARTER, 60)]]);

  expect(readMidi(whole.slice(0, whole.length - 6))).toEqual({ problem: 'broken' });
});

test('a file that counts time in frames a second (SMPTE) says so', () => {
  expect(readMidi(midiFile(0, [[]], 0xe728))).toEqual({ problem: 'smpteTime' });
});

test('a format 2 file, songs one after another, says so', () => {
  expect(readMidi(midiFile(2, [[]]))).toEqual({ problem: 'severalSongs' });
});
