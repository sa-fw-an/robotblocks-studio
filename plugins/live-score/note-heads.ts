import type { Fraction } from '@rbs/plugin-api';

/** How a note value is drawn: its plain value as 1 over a power of two (4 is a quarter note), and its dots. */
export type NoteHead = { valueBottom: number; dots: number };

const MOST_DOTS = 2;
// A whole note is the longest head drawn; longer notes show as wide as they sound.
const WHOLE = 1;

/** The head for a note value: the longest plain value that fits, with up to two dots. A tuplet's value is drawn as the plain value below it. */
export function noteHead(value: Fraction): NoteHead {
  const length = value.top / value.bottom;
  const plain = Math.min(WHOLE, 2 ** Math.floor(Math.log2(length)));
  let left = length - plain;
  let dots = 0;
  for (let dot = plain / 2; dots < MOST_DOTS && left >= dot; dot /= 2) {
    left -= dot;
    dots += 1;
  }
  return { valueBottom: Math.round(1 / plain), dots };
}
