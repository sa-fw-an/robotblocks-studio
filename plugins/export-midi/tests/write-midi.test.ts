import type { Booking, HeadlessRender, SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { MeterNumbers } from '../../score/services';
import type { KeyChange } from '../key-changes';
import { writeMidi } from '../write-midi';
import type { StartTiming } from '../write-midi';
import { readMidi } from './read-midi';
import type { ReadMidi } from './read-midi';

// At 60 quarter notes a minute, one second is one quarter note: 480 ticks.
const START: StartTiming = { quartersPerMinute: 60, meter: { numerator: 4, denominator: 4 } };
const MIDDLE_C_HZ = 261.6256;
const A4_HZ = 440;
// The score service gives each drum's key, each instrument's program and the meter rule; a plugin's tests may not use another plugin, so these stand in.
const drumKeyOf = (instrument: string) => (instrument === 'drums.snare' ? 38 : 36);
const PROGRAMS: Record<string, number> = { 'sound.violin': 40, 'sound.flute': 73 };
const programOf = (instrument: string) => PROGRAMS[instrument] ?? 0;
const meterNumbers: MeterNumbers = (meter) => ({
  top: meter.beatsPerBar * meter.beatValue.top,
  bottom: meter.beatValue.bottom,
});

type TestNote = {
  thread?: number;
  instrument?: string;
  hz?: number;
  at?: number;
  length?: number;
  volume?: number;
};

function note(made: TestNote = {}): Booking {
  const {
    thread = 1,
    instrument = 'sound.piano',
    hz = A4_HZ,
    at = 0,
    length = 1,
    volume = 50,
  } = made;
  const data = {
    channel: `${String(thread)}/${instrument}`,
    instrument,
    hz,
    at,
    length,
    volume,
  };
  return { name: 'sound.note', runTime: at, data };
}

function hit(channel: string, instrument: string, at: number): Booking {
  const data = { channel, instrument, at, length: 0.5, volume: 100 };
  return { name: 'sound.hit', runTime: at, data };
}

function message(name: string, runTime: number, data: SentMessage['data']): SentMessage {
  return { name, runTime, data };
}

function render(bookings: Booking[], messages: SentMessage[] = []): HeadlessRender {
  return { bookings, messages, endReason: 'finished', endTime: 4 };
}

// The written file, which every test here expects, since each plays a note MIDI can write.
function fileOf(made: HeadlessRender, keys: readonly KeyChange[] = []): Uint8Array {
  const file = writeMidi(made, START, { keys, drumKeyOf, programOf, meterNumbers });
  if (file === undefined) throw new Error('No note was written');
  return file;
}

function readWritten(bookings: Booking[], messages: SentMessage[] = []) {
  return readMidi(fileOf(render(bookings, messages)));
}

test('the file is format 1 with 480 ticks to a quarter note, and starts with "MThd"', () => {
  const bytes = fileOf(render([note()]));
  const file = readMidi(bytes);

  expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('MThd');
  expect(file.format).toBe(1);
  expect(file.ticksPerQuarter).toBe(480);
});

test('a note becomes a note on and a note off on its exact ticks, with volume 50 as velocity 64', () => {
  const file = readWritten([note({ hz: MIDDLE_C_HZ, at: 1, length: 0.5 })]);

  expect(file.tracks[1]).toEqual([
    { tick: 0, bytes: [0xc0, 0] },
    { tick: 480, bytes: [0x90, 60, 64] },
    { tick: 720, bytes: [0x80, 60, 0] },
    { tick: 720, bytes: [0xff, 0x2f, 0] },
  ]);
});

test('a stack turned down in the Mixer is written softer, and a silent note or stack is left out', () => {
  const mixed = (at: number, mixVolume: number): Booking => {
    const plain = note({ hz: MIDDLE_C_HZ, at });
    // Cast: `note` makes this data as an object.
    return { ...plain, data: { ...(plain.data as object), mixVolume } };
  };
  const file = readWritten([mixed(0, 50), mixed(2, 0), note({ at: 3, volume: 0 })]);

  const noteOns = file.tracks[1]?.filter(({ bytes }) => bytes[0] === 0x90);
  expect(noteOns).toEqual([{ tick: 0, bytes: [0x90, 60, 32] }]);
});

test('each instrument plays as its General MIDI program, like violin as 40', () => {
  const file = readWritten([note({ instrument: 'sound.violin' })]);

  expect(file.tracks[1]?.[0]).toEqual({ tick: 0, bytes: [0xc0, 40] });
});

test('drums play on channel 10 with the drum keys they are given, like the snare as 38', () => {
  const file = readWritten([hit('1/drums.snare', 'drums.snare', 0)]);

  expect(file.tracks[1]?.slice(0, 2)).toEqual([
    { tick: 0, bytes: [0x99, 38, 127] },
    { tick: 240, bytes: [0x89, 38, 0] },
  ]);
});

test('each track starts with the name of its thread from its Start block; a thread with none has no name', () => {
  const started = (name: string) => message('run.threadStarted', 0, { stack: 's', name });
  const file = readWritten([note(), note({ thread: 2 })], [started('Tune'), started('')]);

  expect(file.tracks[1]?.[0]).toEqual({ tick: 0, bytes: [0xff, 0x03, 4, 84, 117, 110, 101] });
  expect(file.tracks[2]?.[0]?.bytes[0]).toBe(0xc1);
});

test('each thread and instrument is its own track, on its own channel', () => {
  const file = readWritten([
    note(),
    note({ thread: 2 }),
    note({ thread: 2, instrument: 'sound.flute' }),
  ]);

  expect(file.tracks).toHaveLength(4);
  expect(file.tracks.slice(1).map((track) => track[0]?.bytes)).toEqual([
    [0xc0, 0],
    [0xc1, 0],
    [0xc2, 73],
  ]);
});

test('tuned tracks skip the drum channel', () => {
  const bookings = Array.from({ length: 10 }, (_unused, thread) => note({ thread }));

  const file = readWritten(bookings);

  expect(file.tracks[10]?.[0]?.bytes).toEqual([0xca, 0]);
});

test('each tempo is a tempo event on its tick', () => {
  const file = readWritten(
    [note(), note({ at: 1.5 })],
    [message('music.tempoChanged', 1, { thread: 1, bpm: 120, isMaster: false })],
  );

  expect(file.tracks[0]).toEqual([
    { tick: 0, bytes: [0xff, 0x51, 3, 0x0f, 0x42, 0x40] },
    { tick: 0, bytes: [0xff, 0x58, 4, 4, 2, 24, 8] },
    { tick: 480, bytes: [0xff, 0x51, 3, 0x07, 0xa1, 0x20] },
    { tick: 480, bytes: [0xff, 0x2f, 0] },
  ]);
  expect(file.tracks[1]?.[3]).toEqual({ tick: 960, bytes: [0x90, 69, 64] });
});

test('a meter of 2 beats of 3/8 is written as 6/8 on its tick, and those MIDI cannot write are left out', () => {
  const meter = (at: number, beatsPerBar: number, beatValue: string) =>
    message('music.meterChanged', at, { thread: 1, beatsPerBar, beatValue });
  const file = readWritten(
    [note({ length: 3 })],
    [meter(1, 2, '3/8'), meter(2, 3, '1/3'), meter(2.5, 300, '1/4')],
  );

  expect(file.tracks[0]?.filter((event) => event.bytes[1] === 0x58)).toEqual([
    { tick: 0, bytes: [0xff, 0x58, 4, 4, 2, 24, 8] },
    { tick: 480, bytes: [0xff, 0x58, 4, 6, 3, 24, 8] },
  ]);
});

test('a run whose notes are all silent or out of range writes no file', () => {
  const silent = note({ volume: 0 });
  const tooHigh = note({ hz: 20_000, at: 1 });

  expect(
    writeMidi(render([silent, tooHigh]), START, { keys: [], drumKeyOf, programOf, meterNumbers }),
  ).toBe(undefined);
});

test('each key goes on its tick in the first track, flats as a negative byte and minor marked', () => {
  const keys = [
    { seconds: 0, fifths: -2, isMinor: false },
    { seconds: 1, fifths: 0, isMinor: true },
  ];
  const file = readMidi(fileOf(render([note()]), keys));

  expect(file.tracks[0]).toContainEqual({ tick: 0, bytes: [0xff, 0x59, 2, 0xfe, 0] });
  expect(file.tracks[0]).toContainEqual({ tick: 480, bytes: [0xff, 0x59, 2, 0, 1] });
});

test('a pitch between two keys plays the nearest key, bent to the pitch', () => {
  const eighthToneAboveA = A4_HZ * 2 ** (0.25 / 12);
  const file = readWritten([note({ hz: eighthToneAboveA }), note({ at: 1 })]);

  expect(file.tracks[1]).toContainEqual({ tick: 0, bytes: [0xe0, 0, 72] });
  expect(file.tracks[1]).toContainEqual({ tick: 480, bytes: [0xe0, 0, 64] });
});

// Every hertz each tuned note sounds at while it lasts, from its key and its channel's bends, in the order they start.
function hertzHeard(file: ReadMidi): number[][] {
  const bends = new Map<number, number>();
  let sounding: { channel: number; key: number; hertz: number[] }[] = [];
  const heard: number[][] = [];
  const hertzOf = (channel: number, key: number): number =>
    A4_HZ * 2 ** ((key - 69 + (((bends.get(channel) ?? 8192) - 8192) / 8192) * 2) / 12);
  const events = file.tracks.flat().toSorted((first, second) => first.tick - second.tick);
  for (const { bytes } of events) {
    const [status = 0, key = 0, high = 0] = bytes;
    const channel = status & 0x0f;
    if (status >> 4 === 0x9 && channel !== 9) {
      const hertz = [hertzOf(channel, key)];
      sounding.push({ channel, key, hertz });
      heard.push(hertz);
    }
    if (status >> 4 === 0x8) {
      sounding = sounding.filter((on) => on.channel !== channel || on.key !== key);
    }
    if (status >> 4 === 0xe) {
      bends.set(channel, key + high * 128);
      for (const on of sounding.filter((note) => note.channel === channel))
        on.hertz.push(hertzOf(channel, on.key));
    }
  }
  return heard;
}

// Each note sounds at one pitch only, within a tenth of a cent of the one asked for.
function expectPitches(file: ReadMidi, asked: readonly number[]): void {
  const heard = hertzHeard(file);
  expect(heard.map((hertz) => hertz.length)).toEqual(asked.map(() => 1));
  heard.forEach(([hertz = 0], index) => {
    expect(Math.abs(1200 * Math.log2(hertz / (asked[index] ?? 0)))).toBeLessThan(0.1);
  });
}

const JUST_TRIAD = [264, 330, 396];

test('each note of a just chord keeps its own pitch, on channels that all play the same instrument', () => {
  const chord = JUST_TRIAD.map((hz) => note({ hz, instrument: 'sound.violin' }));
  const other = note({ thread: 2, instrument: 'sound.flute' });
  const file = readWritten([...chord, other, hit('3/drums.snare', 'drums.snare', 0)]);

  expectPitches(file, [...JUST_TRIAD, A4_HZ]);
  // The other track keeps channel 2 and the drums channel 10, so the chord takes 1, 3 and 4.
  const openings = file.tracks[1]?.filter(({ bytes }) => [0xb, 0xc].includes((bytes[0] ?? 0) >> 4));
  expect(openings?.map(({ tick, bytes }) => [tick, ...bytes])).toEqual(
    [0, 2, 3].flatMap((channel) => [
      [0, 0xc0 | channel, 40],
      [0, 0xb0 | channel, 7, 100],
      [0, 0xb0 | channel, 101, 0],
      [0, 0xb0 | channel, 100, 0],
      [0, 0xb0 | channel, 6, 2],
      [0, 0xb0 | channel, 38, 0],
    ]),
  );
  expect(file.tracks[3]?.[0]?.bytes).toEqual([0x99, 38, 127]);
});

test('bent notes that overlap only in part, or come out of order, keep their pitches', () => {
  const [low = 0, middle = 0, high = 0] = JUST_TRIAD;
  const file = readWritten([
    note({ hz: high, at: 1, length: 2 }),
    note({ hz: low, at: 0, length: 1.5 }),
    note({ hz: middle, at: 1.5, length: 1 }),
    note({ hz: low, at: 3 }),
  ]);

  expectPitches(file, [low, high, middle, low]);
});

test('when a chord needs more than 15 channels, the notes left over never move the others', () => {
  const closePitches = Array.from({ length: 17 }, (_unused, step) => 300 * 2 ** (step / 100));
  const heard = hertzHeard(readWritten(closePitches.map((hz) => note({ hz }))));

  expect(heard.map((hertz) => hertz.length)).toEqual(closePitches.map(() => 1));
  heard.slice(0, 15).forEach(([hertz = 0], index) => {
    expect(hertz).toBeCloseTo(closePitches[index] ?? 0, 1);
  });
});

test('notes of a temperament that repeats at 3/1 play the nearest key, bent to the pitch', () => {
  const tritaves = [MIDDLE_C_HZ * 3, MIDDLE_C_HZ * 9, MIDDLE_C_HZ / 3];
  const file = readWritten(tritaves.map((hz, index) => note({ hz, at: index })));

  // 3/1 is a fifth and an octave plus 1.955 cents: G5 bent up, D7 bent up twice as far, F2 bent down.
  expect(file.tracks[1]).toContainEqual({ tick: 0, bytes: [0xe0, 80, 64] });
  expect(file.tracks[1]).toContainEqual({ tick: 0, bytes: [0x90, 79, 64] });
  expect(file.tracks[1]).toContainEqual({ tick: 480, bytes: [0xe0, 32, 65] });
  expect(file.tracks[1]).toContainEqual({ tick: 480, bytes: [0x90, 98, 64] });
  expect(file.tracks[1]).toContainEqual({ tick: 960, bytes: [0xe0, 48, 63] });
  expect(file.tracks[1]).toContainEqual({ tick: 960, bytes: [0x90, 41, 64] });
});

test('a note that ends as the next one on its key starts is turned off first, so both are heard', () => {
  const file = readWritten([note(), note({ at: 1 })]);

  expect(file.tracks[1]?.slice(2, 4)).toEqual([
    { tick: 480, bytes: [0x80, 69, 0] },
    { tick: 480, bytes: [0x90, 69, 64] },
  ]);
});

test('other bookings, like drawings, are not written', () => {
  const drawing: Booking = { name: 'stage.drawing', runTime: 0, data: { kind: 'clear' } };

  const file = readWritten([note(), drawing]);

  // The first track holds the tempo and meter; the note's track is the only other.
  expect(file.tracks).toHaveLength(2);
});
