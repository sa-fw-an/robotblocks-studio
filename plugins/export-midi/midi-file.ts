/** One event of a track: the tick it happens on, and its bytes, like [0x90, 60, 100] for a note on. */
export type MidiEvent = { tick: number; bytes: number[] };

// Format 1: every track plays at once, and the first track holds the tempo and meter.
const FORMAT_ALL_TRACKS_TOGETHER = 1;
const HEADER_LENGTH = 6;
const END_OF_TRACK = [0xff, 0x2f, 0x00];
const SEVEN_BITS = 0x7f;
const MORE_BYTES_FOLLOW = 0x80;

function ascii(text: string): number[] {
  return [...new TextEncoder().encode(text)];
}

// Numbers in a MIDI file are written biggest byte first.
function twoBytes(value: number): number[] {
  return [(value >>> 8) & 0xff, value & 0xff];
}

function fourBytes(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, ...twoBytes(value)];
}

/** A number as MIDI writes the ticks between events and a meta event's length: 7 bits a byte, biggest first, the top bit set on every byte but the last. */
export function variableLength(value: number): number[] {
  const bytes = [value & SEVEN_BITS];
  for (let rest = value >>> 7; rest > 0; rest >>>= 7) {
    bytes.unshift((rest & SEVEN_BITS) | MORE_BYTES_FOLLOW);
  }
  return bytes;
}

// Each event is written after the ticks since the event before it. `events` are in tick order.
function trackChunk(events: readonly MidiEvent[]): number[] {
  const body: number[] = [];
  let lastTick = 0;
  for (const event of events) {
    body.push(...variableLength(event.tick - lastTick), ...event.bytes);
    lastTick = event.tick;
  }
  body.push(0, ...END_OF_TRACK);
  return [...ascii('MTrk'), ...fourBytes(body.length), ...body];
}

/** A Standard MIDI File with these tracks, each already in tick order. */
export function writeMidiFile(
  tracks: readonly (readonly MidiEvent[])[],
  ticksPerQuarter: number,
): Uint8Array {
  const header = [
    ...ascii('MThd'),
    ...fourBytes(HEADER_LENGTH),
    ...twoBytes(FORMAT_ALL_TRACKS_TOGETHER),
    ...twoBytes(tracks.length),
    ...twoBytes(ticksPerQuarter),
  ];
  return Uint8Array.from([...header, ...tracks.flatMap(trackChunk)]);
}
