// Small MIDI files built byte by byte, so each test shows exactly what the file holds.

/** Ticks a quarter note in the test files. */
export const QUARTER = 480;
const END_OF_TRACK = [0xff, 0x2f, 0x00];

// The ticks since the event before, 7 bits a byte, biggest first.
export function ticks(value: number): number[] {
  const bytes = [value & 0x7f];
  for (let rest = value >>> 7; rest > 0; rest >>>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
}

export function noteOn(wait: number, key: number, channel = 0, velocity = 100): number[] {
  return [...ticks(wait), 0x90 | channel, key, velocity];
}

export function noteOff(wait: number, key: number, channel = 0): number[] {
  return [...ticks(wait), 0x80 | channel, key, 0];
}

export function program(channel: number, number: number): number[] {
  return [0, 0xc0 | channel, number];
}

// 500 000 microseconds a quarter note is 120 a minute.
export function tempo(wait: number, microseconds: number): number[] {
  return [
    ...ticks(wait),
    0xff,
    0x51,
    3,
    microseconds >>> 16,
    (microseconds >>> 8) & 0xff,
    microseconds & 0xff,
  ];
}

export function meter(wait: number, top: number, bottomPower: number): number[] {
  return [...ticks(wait), 0xff, 0x58, 4, top, bottomPower, 24, 8];
}

export function keySignature(wait: number, sharps: number, isMinor: boolean): number[] {
  return [...ticks(wait), 0xff, 0x59, 2, sharps & 0xff, isMinor ? 1 : 0];
}

export function trackName(text: string): number[] {
  const bytes = [...new TextEncoder().encode(text)];
  return [0, 0xff, 0x03, bytes.length, ...bytes];
}

function fourBytes(value: number): number[] {
  return [value >>> 24, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

/** A Standard MIDI File of these tracks, each a list of events that this file ends, `waitToEnd` ticks after the last. */
export function midiFile(
  format: number,
  tracks: number[][],
  division = QUARTER,
  waitToEnd = ticks(0),
): Uint8Array {
  const header = [0x4d, 0x54, 0x68, 0x64, ...fourBytes(6), 0, format, 0, tracks.length];
  const chunks = tracks.flatMap((events) => {
    const body = [...events, ...waitToEnd, ...END_OF_TRACK];
    return [0x4d, 0x54, 0x72, 0x6b, ...fourBytes(body.length), ...body];
  });
  return Uint8Array.from([...header, division >>> 8, division & 0xff, ...chunks]);
}
