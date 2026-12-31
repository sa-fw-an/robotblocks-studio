/** A key for `set-key`, like `{ tonic: 'Bb', mode: 'dorian' }`. */
type SongKey = { tonic: string; mode: string };

/** A key signature: the key it names (none for `K:none`) and the sharps (1) or flats (-1) it gives each capital letter. */
export type Signature = { key: SongKey | undefined; alters: Record<string, number> };

/** What a `K:` field says: its signature, whether the staff is a drum staff, and its clef's octave shift, each only when it says so. */
export type KeyField = { signature?: Signature; isDrums?: boolean; octaveShift?: number };

// ABC names a mode by its first three letters, any case; `m` alone is minor. Each mode's
// signature is its tonic's major one moved this many fifths: D dorian has C major's (-2).
const MODES: [string, string, number][] = [
  ['maj', 'major', 0],
  ['ion', 'ionian', 0],
  ['mix', 'mixolydian', -1],
  ['dor', 'dorian', -2],
  ['min', 'minor', -3],
  ['aeo', 'aeolian', -3],
  ['phr', 'phrygian', -4],
  ['lyd', 'lydian', 1],
  ['loc', 'locrian', -5],
];
// How many fifths above C each letter is.
const LETTER_FIFTHS: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FIFTHS_PER_SHARP = 7;
const TONIC = /^([A-G])([#b]?)(.*)$/;
const EXPLICIT_ACCIDENTAL = /^(\^\^|\^|__|_|=)([a-gA-G])$/;
const ACCIDENTAL_ALTERS: Record<string, number> = { '^^': 2, '^': 1, '=': 0, _: -1, __: -2 };
const ACCIDENTAL_SHARPS: Record<string, number> = { '#': 1, b: -1 };
/** No key named, and no sharps or flats. */
export const NO_SIGNATURE: Signature = { key: undefined, alters: {} };
// Highland bagpipe music: `HP` writes no signature; `Hp` writes F♯ and C♯, the pipes' A mixolydian.
const PIPES: Signature = { key: { tonic: 'A', mode: 'mixolydian' }, alters: { F: 1, C: 1 } };

function signatureAlters(fifths: number): Record<string, number> {
  const alters: Record<string, number> = {};
  SHARP_ORDER.forEach((letter, index) => {
    alters[letter] = Math.floor((fifths - index + FIFTHS_PER_SHARP - 1) / FIFTHS_PER_SHARP);
  });
  return alters;
}

function findMode(word: string): [string, string, number] | undefined {
  const lower = word.toLowerCase();
  if (lower === 'm') return MODES.find(([prefix]) => prefix === 'min');
  return MODES.find(([prefix]) => lower.startsWith(prefix));
}

// A mode word, if the next word is one, else major.
function readMode(words: string[]): [string, string, number] {
  const mode = findMode(words[0] ?? '');
  if (mode === undefined) return ['maj', 'major', 0];
  words.shift();
  return mode;
}

// The tonic, then a mode word if there is one. The words left are clefs and accidentals.
function readTonic(words: string[]): Signature | undefined {
  const match = TONIC.exec(words[0] ?? '');
  if (match === null) return undefined;
  const [, letter = 'C', accidental = '', rest = ''] = match;
  words.shift();
  if (rest !== '') words.unshift(rest);
  const [, modeName, modeFifths] = readMode(words);
  const sharps = ACCIDENTAL_SHARPS[accidental] ?? 0;
  const fifths = (LETTER_FIFTHS[letter] ?? 0) + sharps * FIFTHS_PER_SHARP + modeFifths;
  const key = { tonic: letter + accidental, mode: modeName };
  return { key, alters: signatureAlters(fifths) };
}

function readSignature(words: string[]): Signature | undefined {
  const first = words[0];
  if (first === 'none' || first === 'HP' || first === 'Hp') {
    words.shift();
    return first === 'Hp' ? PIPES : NO_SIGNATURE;
  }
  return readTonic(words);
}

// `^f _b` after the key change those letters; with `exp` they are the whole signature.
function withAccidentals(
  signature: Signature | undefined,
  words: readonly string[],
): Signature | undefined {
  const accidentals = words.flatMap((word) => {
    const match = EXPLICIT_ACCIDENTAL.exec(word);
    return match === null ? [] : [match];
  });
  if (accidentals.length === 0) return signature;
  const start = signature ?? NO_SIGNATURE;
  const alters = words.includes('exp') ? {} : { ...start.alters };
  for (const [, sign = '=', letter = 'C'] of accidentals) {
    alters[letter.toUpperCase()] = ACCIDENTAL_ALTERS[sign] ?? 0;
  }
  return { key: start.key, alters };
}

// ABC lets `clef=` be left out before these names, like `treble-8` or `bass`.
const BARE_CLEF = /^(perc|(treble|alto|tenor|bass)\d?([+-]8)?)$/;

function findClef(words: readonly string[]): string | undefined {
  const clef = words.find((word) => word.startsWith('clef=') || BARE_CLEF.test(word));
  return clef?.replace('clef=', '');
}

/** Whether a `K:` or `V:` field's words mark a drum staff (`perc` or `clef=perc`), a pitched one (any
 * other clef), or say nothing of it. */
export function readIsDrums(words: readonly string[]): boolean | undefined {
  return findClef(words)?.startsWith('perc');
}

/** How many octaves a `K:` or `V:` field's clef moves each written note: `treble-8` sounds an
 * octave lower, `bass+8` an octave higher, any other clef 0. Undefined when it names no clef. */
export function readOctaveShift(words: readonly string[]): number | undefined {
  const clef = findClef(words);
  if (clef === undefined) return undefined;
  if (clef.endsWith('-8')) return -1;
  return clef.endsWith('+8') ? 1 : 0;
}

/** Reads a `K:` field, like `K:Bb dorian clef=bass` or `K:D exp ^f ^c`. */
export function readKeyField(value: string): KeyField {
  const words = value
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '');
  const signature = withAccidentals(readSignature(words), words);
  const isDrums = readIsDrums(words);
  const octaveShift = readOctaveShift(words);
  return {
    ...(signature === undefined ? {} : { signature }),
    ...(isDrums === undefined ? {} : { isDrums }),
    ...(octaveShift === undefined ? {} : { octaveShift }),
  };
}
