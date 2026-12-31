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

test('a file it can not read says why: not MIDI, cut short, time in frames a second, or several songs', () => {
  const whole = midiFile(0, [[...noteOn(0, 60), ...noteOff(QUARTER, 60)]]);

  expect(readMidi(new TextEncoder().encode('Hello, this is text'))).toEqual({ problem: 'notMidi' });
  expect(readMidi(whole.slice(0, whole.length - 12))).toEqual({ problem: 'broken' });
  expect(readMidi(midiFile(0, [[]], 0xe728))).toEqual({ problem: 'smpteTime' });
  expect(readMidi(midiFile(2, [[]]))).toEqual({ problem: 'severalSongs' });
});

test('a last track cut short keeps every whole event before the cut', () => {
  const events = [...noteOn(0, 60), ...noteOff(QUARTER, 60), ...noteOn(0, 62)];
  const whole = midiFile(1, [[...tempo(0, 500_000)], events]);
  const eventsWithout = (missingBytes: number) =>
    readFile(whole.slice(0, whole.length - missingBytes)).tracks[1]?.length;

  // The end of the track is 4 bytes, and the last note before it 4 more.
  expect([1, 2, 3, 4].map(eventsWithout)).toEqual([3, 3, 3, 3]);
  expect([5, 8].map(eventsWithout)).toEqual([2, 2]);
});

test('a file cut short before its last track, or before that track has a note, is broken', () => {
  const song = [...noteOn(0, 60), ...noteOff(QUARTER, 60)];
  const cut = (tracks: number[][], missingBytes: number) => {
    const whole = midiFile(1, tracks);
    return readMidi(whole.slice(0, whole.length - missingBytes));
  };

  // An empty track is 12 bytes: its name, its length and its end.
  expect(cut([song, []], 13)).toEqual({ problem: 'broken' });
  expect(cut([song, []], 12)).toEqual({ problem: 'broken' });
  expect(cut([song, []], 1)).toEqual({ problem: 'broken' });
  expect(cut([[0, 0x90, 0xff, 100, ...song]], 1)).toEqual({ problem: 'broken' });
});

test('a chunk that is not a track, and bytes after the last track, are skipped', () => {
  const file = midiFile(0, [noteOn(0, 60)]);
  const junk = [...new TextEncoder().encode('Junk'), 0, 0, 0, 2, 0x90, 60];
  const withJunk = Uint8Array.from([...file.slice(0, 14), ...junk, ...file.slice(14), 42]);

  expect(readFile(withJunk)).toEqual(readFile(file));
});

test('running status goes on after a text or a system exclusive message in between', () => {
  const text = [0, 0xff, 0x01, 1, 65];
  const exclusive = [0, 0xf0, 2, 0x7e, 0xf7];
  const events = [...noteOn(0, 60), ...text, 0, 62, 100, ...exclusive, 0, 64, 100];

  const keys = readFile(midiFile(0, [events])).tracks[0]?.map((event) =>
    event.kind === 'note' ? event.key : event.kind,
  );
  expect(keys).toEqual([60, 62, 64, 'end']);
});

test('a wait may take 1 to 4 bytes, with zeros in front, but not 5', () => {
  const waits = [[0x60], [0x80, 0x60], [0x80, 0x80, 0x60], [0x80, 0x80, 0x80, 0x60]];
  const fileWith = (wait: number[]) => midiFile(0, [[...wait, 0x90, 60, 100]]);

  for (const wait of waits) expect(readFile(fileWith(wait)).tracks[0]?.[0]?.tick).toBe(96);
  expect(readFile(fileWith([0xff, 0xff, 0xff, 0x7f])).tracks[0]?.[0]?.tick).toBe(2 ** 28 - 1);
  expect(readMidi(fileWith([0x80, 0x80, 0x80, 0x80, 0x60]))).toEqual({ problem: 'broken' });
});
