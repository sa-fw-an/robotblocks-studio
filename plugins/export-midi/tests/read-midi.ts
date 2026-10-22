import type { MidiEvent } from '../midi-file';

/** A MIDI file read back: its header numbers, and each track's events with their ticks counted from the start. */
export type ReadMidi = { format: number; ticksPerQuarter: number; tracks: MidiEvent[][] };

const META = 0xff;
const PROGRAM_CHANGE = 0xc0;
const CHANNEL_PRESSURE = 0xd0;

function readNumber(bytes: Uint8Array, at: number, length: number): number {
  let value = 0;
  for (let index = 0; index < length; index++) value = value * 256 + (bytes[at + index] ?? 0);
  return value;
}

function readVariableLength(bytes: Uint8Array, at: number): { value: number; next: number } {
  let value = 0;
  let next = at;
  for (;;) {
    const byte = bytes[next] ?? 0;
    next += 1;
    value = value * 128 + (byte & 0x7f);
    if (byte < 0x80) return { value, next };
  }
}

// How many bytes an event takes, after its time. Our writer never leaves out a repeated status byte.
function eventLength(bytes: Uint8Array, at: number): number {
  const status = bytes[at] ?? 0;
  if (status === META) {
    const { value, next } = readVariableLength(bytes, at + 2);
    return next - at + value;
  }
  const kind = status & 0xf0;
  return kind === PROGRAM_CHANGE || kind === CHANNEL_PRESSURE ? 2 : 3;
}

function readTrack(bytes: Uint8Array, start: number, end: number): MidiEvent[] {
  const events: MidiEvent[] = [];
  let tick = 0;
  let at = start;
  while (at < end) {
    const time = readVariableLength(bytes, at);
    tick += time.value;
    const length = eventLength(bytes, time.next);
    events.push({ tick, bytes: [...bytes.slice(time.next, time.next + length)] });
    at = time.next + length;
  }
  return events;
}

/** Reads a Standard MIDI File, so tests can check its events by name instead of by byte position. */
export function readMidi(bytes: Uint8Array): ReadMidi {
  const trackCount = readNumber(bytes, 10, 2);
  const tracks: MidiEvent[][] = [];
  let at = 14;
  for (let track = 0; track < trackCount; track++) {
    const length = readNumber(bytes, at + 4, 4);
    tracks.push(readTrack(bytes, at + 8, at + 8 + length));
    at += 8 + length;
  }
  return { format: readNumber(bytes, 8, 2), ticksPerQuarter: readNumber(bytes, 12, 2), tracks };
}
