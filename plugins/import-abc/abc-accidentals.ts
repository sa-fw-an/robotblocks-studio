/** An accidental written before a note: how many semitones it moves the note (0 for a natural), and how many letters it takes. */
type WrittenAccidental = { semitones: number; length: number };

const WHOLE_ACCIDENTALS: [string, number][] = [
  ['^^', 2],
  ['__', -2],
  ['^', 1],
  ['_', -1],
  ['=', 0],
];
const PART_ACCIDENTAL = /([\^_])(\d*)\/(\d*)/y;
// No note is written more than a double sharp or flat away, so more is a broken file.
const MOST_SEMITONES = 2;

// `^/` and `_/` are a quarter tone up and down, half a semitone; `^3/2` is one and a half, `^1/4` a quarter.
function partAccidentalAt(text: string, at: number): WrittenAccidental | undefined {
  PART_ACCIDENTAL.lastIndex = at;
  const found = PART_ACCIDENTAL.exec(text);
  if (found === null) return undefined;
  const [written, sign, top = '', bottom = ''] = found;
  const semitones = Number(top === '' ? 1 : top) / Number(bottom === '' ? 2 : bottom);
  if (semitones > MOST_SEMITONES) return undefined;
  return { semitones: sign === '^' ? semitones : -semitones, length: written.length };
}

/** The accidental written at this place in a line of ABC music, or undefined when there is none. */
export function accidentalAt(text: string, at: number): WrittenAccidental | undefined {
  const part = partAccidentalAt(text, at);
  if (part !== undefined) return part;
  const found = WHOLE_ACCIDENTALS.find(([sign]) => text.startsWith(sign, at));
  if (found === undefined) return undefined;
  return { semitones: found[1], length: found[0].length };
}
