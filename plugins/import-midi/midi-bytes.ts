/** Thrown when a file ends too soon or breaks the MIDI rules, so the tool can say the file is broken. */
export class BrokenMidiError extends Error {}

/** Thrown when the bytes end inside an event, as in a file cut short. */
export class EndsTooSoonError extends BrokenMidiError {}

const BYTE_VALUES = 256;
const SEVEN_BITS = 0x7f;
const MORE_BYTES_FOLLOW = 0x80;
// The MIDI rules allow at most 4 bytes for a number of ticks.
const MOST_VARIABLE_LENGTH_BYTES = 4;

/** Reads a MIDI file's bytes in order, from `start` up to (not including) `end`. */
export function makeByteReader(bytes: Uint8Array, start: number, end: number) {
  let at = start;

  const byte = (): number => {
    const value = bytes[at];
    if (at >= end || value === undefined) throw new EndsTooSoonError('The file ends too soon');
    at += 1;
    return value;
  };
  // Numbers in a MIDI file are written biggest byte first.
  const number = (length: number): number => {
    let value = 0;
    for (let index = 0; index < length; index++) value = value * BYTE_VALUES + byte();
    return value;
  };
  // A number of ticks is written 7 bits a byte, biggest first, with the top bit set on every byte but the last.
  const variableLength = (): number => {
    let value = 0;
    for (let count = 0; count < MOST_VARIABLE_LENGTH_BYTES; count++) {
      const next = byte();
      value = value * MORE_BYTES_FOLLOW + (next & SEVEN_BITS);
      if (next < MORE_BYTES_FOLLOW) return value;
    }
    throw new BrokenMidiError('A number is longer than 4 bytes');
  };
  const take = (length: number): Uint8Array => {
    if (at + length > end) throw new EndsTooSoonError('The file ends too soon');
    at += length;
    return bytes.slice(at - length, at);
  };

  return {
    byte,
    number,
    variableLength,
    take,
    text: (length: number): string => new TextDecoder().decode(take(length)),
    bytesLeft: (): number => end - at,
    isAtEnd: (): boolean => at >= end,
  };
}

/** Reads a MIDI file's bytes in order. */
export type ByteReader = ReturnType<typeof makeByteReader>;
