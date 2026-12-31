import { BrokenMidiError, EndsTooSoonError, makeByteReader } from './midi-bytes';
import type { ByteReader } from './midi-bytes';

/** One event of a MIDI track that the import uses, at its tick counted from the start of the song.
 * A note's velocity, 1 to 127, is how hard its key is struck; at 0 the note ends. */
export type MidiEvent =
  | { kind: 'note'; tick: number; channel: number; key: number; velocity: number }
  | { kind: 'program'; tick: number; channel: number; program: number }
  | { kind: 'tempo'; tick: number; microsecondsPerQuarter: number }
  | { kind: 'meter'; tick: number; numerator: number; denominator: number }
  | { kind: 'key'; tick: number; sharps: number; isMinor: boolean }
  | { kind: 'name'; tick: number; text: string }
  | { kind: 'end'; tick: number };

/** A Standard MIDI File as the import reads it: how many ticks make a quarter note, and each track's events in time order. */
export type MidiFile = { ticksPerQuarter: number; tracks: MidiEvent[][] };

/** The file, or the text key of what is wrong with it, to show in the window. */
export type MidiReadResult = { file: MidiFile } | { problem: string };

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const PROGRAM_CHANGE = 0xc0;
const CHANNEL_PRESSURE = 0xd0;
const SYSTEM_EXCLUSIVE = 0xf0;
const SYSTEM_EXCLUSIVE_PART = 0xf7;
const META = 0xff;
const META_TRACK_NAME = 0x03;
const META_END_OF_TRACK = 0x2f;
const META_TEMPO = 0x51;
const META_METER = 0x58;
const META_KEY = 0x59;
const FIRST_STATUS = 0x80;
const BYTE_VALUES = 256;
const HIGHEST_SIGNED_BYTE = 127;
// Format 2 holds several songs, one after another, which the import can't place side by side.
const FORMAT_SEVERAL_SONGS = 2;
// With the top bit set, the header counts time in frames a second (SMPTE), not in ticks a quarter note.
const SMPTE_TIME = 0x8000;
const HEADER_LENGTH = 6;
const CHUNK_NAME_LENGTH = 4;
const CHUNK_LENGTH_BYTES = 4;
// The header's format, track count and time division are 2 bytes each.
const HEADER_FIELD_BYTES = 2;

// A tempo is 3 bytes: microseconds a quarter note.
function tempoEvent(data: Uint8Array, tick: number): MidiEvent | undefined {
  const [first = 0, second = 0, third = 0] = data;
  const microsecondsPerQuarter = (first * BYTE_VALUES + second) * BYTE_VALUES + third;
  if (data.length !== 3 || microsecondsPerQuarter === 0) return undefined;
  return { kind: 'tempo', tick, microsecondsPerQuarter };
}

// The meter's bottom number is written as a power of 2: 3 means 8.
function meterEvent(data: Uint8Array, tick: number): MidiEvent | undefined {
  const [numerator = 0, power = 0] = data;
  if (data.length < 2) return undefined;
  return { kind: 'meter', tick, numerator, denominator: 2 ** power };
}

// Sharps are a signed byte: above 0 for sharps, below 0 for flats. Then 1 for minor, 0 for major.
function keyEvent(data: Uint8Array, tick: number): MidiEvent | undefined {
  const [signedSharps = 0, mode = 0] = data;
  if (data.length !== 2) return undefined;
  const sharps = signedSharps > HIGHEST_SIGNED_BYTE ? signedSharps - BYTE_VALUES : signedSharps;
  return { kind: 'key', tick, sharps, isMinor: mode === 1 };
}

function readMeta(reader: ByteReader, tick: number): MidiEvent | undefined {
  const type = reader.byte();
  const data = reader.take(reader.variableLength());
  if (type === META_TRACK_NAME) return { kind: 'name', tick, text: new TextDecoder().decode(data) };
  if (type === META_END_OF_TRACK) return { kind: 'end', tick };
  if (type === META_TEMPO) return tempoEvent(data, tick);
  if (type === META_METER) return meterEvent(data, tick);
  if (type === META_KEY) return keyEvent(data, tick);
  return undefined;
}

function dataByte(reader: ByteReader): number {
  const value = reader.byte();
  if (value >= FIRST_STATUS) throw new BrokenMidiError('A data byte has its top bit set');
  return value;
}

// Pressure, controllers and pitch bend are read past but not used.
function readChannelEvent(
  reader: ByteReader,
  status: number,
  first: number,
  tick: number,
): MidiEvent | undefined {
  const kind = status & 0xf0;
  const channel = status & 0x0f;
  if (kind === PROGRAM_CHANGE) return { kind: 'program', tick, channel, program: first };
  if (kind === CHANNEL_PRESSURE) return undefined;
  const second = dataByte(reader);
  // A note on with velocity 0 is how many files write a note off.
  if (kind === NOTE_ON) return { kind: 'note', tick, channel, key: first, velocity: second };
  if (kind === NOTE_OFF) return { kind: 'note', tick, channel, key: first, velocity: 0 };
  return undefined;
}

// An event that leaves out its status byte (running status) repeats the last channel event's.
function readEvents(chunk: Uint8Array, events: MidiEvent[]): void {
  const reader = makeByteReader(chunk, 0, chunk.length);
  let tick = 0;
  let runningStatus: number | undefined;
  while (!reader.isAtEnd()) {
    tick += reader.variableLength();
    const byte = reader.byte();
    let event: MidiEvent | undefined;
    if (byte === META) {
      event = readMeta(reader, tick);
    } else if (byte === SYSTEM_EXCLUSIVE || byte === SYSTEM_EXCLUSIVE_PART) {
      reader.take(reader.variableLength());
    } else if (byte > SYSTEM_EXCLUSIVE) {
      throw new BrokenMidiError('A file holds no live system messages');
    } else if (byte >= FIRST_STATUS) {
      runningStatus = byte;
      event = readChannelEvent(reader, byte, dataByte(reader), tick);
    } else if (runningStatus === undefined) {
      throw new BrokenMidiError('A track starts without a status byte');
    } else {
      event = readChannelEvent(reader, runningStatus, byte, tick);
    }
    if (event !== undefined) events.push(event);
  }
}

function readTrack(chunk: Uint8Array): MidiEvent[] {
  const events: MidiEvent[] = [];
  readEvents(chunk, events);
  return events;
}

// Some files lose their last bytes. Every event before the cut is whole, so they still play.
function readCutTrack(chunk: Uint8Array): MidiEvent[] {
  const events: MidiEvent[] = [];
  try {
    readEvents(chunk, events);
  } catch (error) {
    if (!(error instanceof EndsTooSoonError)) throw error;
  }
  const hasNotes = events.some((event) => event.kind === 'note' && event.velocity > 0);
  if (!hasNotes) throw new EndsTooSoonError('The last track ends before its first note');
  return events;
}

// Chunks other than tracks are skipped, as the MIDI rules ask.
function readTracks(reader: ByteReader, trackCount: number): MidiEvent[][] {
  const tracks: MidiEvent[][] = [];
  while (tracks.length < trackCount) {
    const name = reader.text(CHUNK_NAME_LENGTH);
    const length = reader.number(CHUNK_LENGTH_BYTES);
    const isLastTrack = name === 'MTrk' && tracks.length === trackCount - 1;
    if (isLastTrack && length > reader.bytesLeft()) {
      tracks.push(readCutTrack(reader.take(reader.bytesLeft())));
      break;
    }
    const chunk = reader.take(length);
    if (name === 'MTrk') tracks.push(readTrack(chunk));
  }
  return tracks;
}

function readFile(bytes: Uint8Array): MidiReadResult {
  const reader = makeByteReader(bytes, 0, bytes.length);
  if (bytes.length < CHUNK_NAME_LENGTH || reader.text(CHUNK_NAME_LENGTH) !== 'MThd') {
    return { problem: 'notMidi' };
  }
  const headerBytes = reader.take(reader.number(CHUNK_LENGTH_BYTES));
  if (headerBytes.length < HEADER_LENGTH) return { problem: 'broken' };
  const header = makeByteReader(headerBytes, 0, headerBytes.length);
  const format = header.number(HEADER_FIELD_BYTES);
  const trackCount = header.number(HEADER_FIELD_BYTES);
  const division = header.number(HEADER_FIELD_BYTES);
  if (format === FORMAT_SEVERAL_SONGS) return { problem: 'severalSongs' };
  if ((division & SMPTE_TIME) !== 0) return { problem: 'smpteTime' };
  if (division === 0 || format > FORMAT_SEVERAL_SONGS) return { problem: 'broken' };
  return { file: { ticksPerQuarter: division, tracks: readTracks(reader, trackCount) } };
}

// The file is the user's own, so anything in it may be wrong: a broken file is said kindly, never a crash.
/** Reads a Standard MIDI File (format 0 or 1, ticks a quarter note), or says what is wrong with it. */
export function readMidi(bytes: Uint8Array): MidiReadResult {
  try {
    return readFile(bytes);
  } catch (error) {
    if (error instanceof BrokenMidiError) return { problem: 'broken' };
    throw error;
  }
}
