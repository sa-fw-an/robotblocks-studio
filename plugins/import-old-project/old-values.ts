import type { PlainValue } from '@rbs/plugin-api';
import { lookUp } from './look-up';

// The old app writes sharps and flats as signs; our pitch and key values write them as # and b.
const ACCIDENTAL_SIGNS: [string, string][] = [
  ['𝄪', '##'],
  ['𝄫', 'bb'],
  ['♯', '#'],
  ['♭', 'b'],
];

// The old drum names that aren't simply our kit id with dashes for spaces.
const DRUM_IDS: Record<string, string> = {
  'kick drum': 'kick',
  'snare drum': 'snare',
  'snare-drum': 'snare',
  'tom tom': 'tom',
  'floor tom tom': 'floor-tom',
  'japanese drum': 'taiko',
  'snare hard': 'hard-snare',
  'snare soft': 'soft-snare',
  'snare roll': 'snare-roll',
  'tom hi': 'high-tom',
  'tom mid': 'mid-tom',
  'tom lo': 'low-tom',
  'cymbal closed': 'closed-hi-hat',
  'cymbal open': 'open-hi-hat',
  'cymbal pedal': 'pedal-hi-hat',
  'sonic cowbell': 'high-cow-bell',
};

// The old noise blocks save their noise by its sound's name, not its words.
const NOISE_IDS: Record<string, string> = {
  noise1: 'white-noise',
  noise2: 'brown-noise',
  noise3: 'pink-noise',
};

// The old colour value blocks, as the hues our colour slots read. The old app loads
// white and black as the numbers 100 and 0, so they work as a shade too.
const COLOR_HUES: Record<string, number> = {
  red: 0,
  orange: 10,
  yellow: 20,
  green: 40,
  blue: 70,
  purple: 90,
  white: 100,
  black: 0,
};

function withDashes(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, '-');
}

/** An old pitch name like `sol♯` or `B♭` in our form, like `sol#` or `Bb`. */
export function toPitchName(text: string): string {
  let name = text.trim();
  for (const [sign, letters] of ACCIDENTAL_SIGNS) name = name.replaceAll(sign, letters);
  return name;
}

function toDrumId(text: string): string {
  return lookUp(DRUM_IDS, text) ?? withDashes(text);
}

// An accidental name like `sharp ♯` as our dropdown id, like `sharp`.
function toAccidentalId(text: string): string {
  return withDashes(text.replace(/[^a-z\s]/gi, ''));
}

/** An old interval name like `major 7` as our dropdown id, like `major-7`. */
export function toIntervalId(text: string): string {
  return withDashes(text);
}

// The old chord names, as our chord dropdown ids.
const CHORD_IDS: Record<string, string> = {
  'triad (root position)': 'triad-root',
  'triad (1st inversion)': 'triad-first-inversion',
  'triad (2nd inversion)': 'triad-second-inversion',
  'seventh (root position)': 'seventh-root',
  'seventh (1st inversion)': 'seventh-first-inversion',
  'seventh (2nd inversion)': 'seventh-second-inversion',
  'seventh (3rd inversion)': 'seventh-third-inversion',
  'ninth (root position)': 'ninth-root',
  'thirteenth (root position)': 'thirteenth-root',
  major: 'major',
  minor: 'minor',
  augmented: 'augmented',
  diminished: 'diminished',
  'major 7th': 'major-seventh',
  'minor 7th': 'minor-seventh',
  'dominant 7th': 'dominant-seventh',
  'minor-major 7th': 'minor-major-seventh',
  'fully-diminished 7th': 'diminished-seventh',
  'half-diminished 7th': 'half-diminished-seventh',
};
// The old app plays its default chord, major, for a chord name it doesn't know.
const DEFAULT_CHORD = 'major';

// The old temperament names that aren't simply ours without a dash.
const TEMPERAMENT_IDS: Record<string, string> = {
  'just intonation': 'just',
  Pythagorean: 'pythagorean',
  '1/3 comma meantone': 'meantone-third',
  '1/4 comma meantone': 'meantone-quarter',
};

// A temperament name like `equal19` as our dropdown id, like `equal-19`.
function toTemperamentId(text: string): string {
  return lookUp(TEMPERAMENT_IDS, text) ?? text.replace(/^equal(\d+)$/, 'equal-$1');
}

// The pure ratio of each named interval, as the old ratio interval plays an interval name.
const INTERVAL_RATIOS: Record<string, number> = {
  'perfect 1': 1,
  'diminished 2': 128 / 125,
  'augmented 1': 25 / 24,
  'chromatic semitone': 25 / 24,
  'minor 2': 16 / 15,
  'major 2': 9 / 8,
  'whole tone': 9 / 8,
  'diminished 3': 144 / 125,
  'augmented 2': 75 / 64,
  'minor 3': 6 / 5,
  'major 3': 5 / 4,
  'diminished 4': 32 / 25,
  'augmented 3': 125 / 96,
  'perfect 4': 4 / 3,
  'augmented 4': 25 / 18,
  'diminished 5': 36 / 25,
  'perfect 5': 3 / 2,
  'diminished 6': 192 / 125,
  'augmented 5': 25 / 16,
  'minor 6': 8 / 5,
  'major 6': 5 / 3,
  'diminished 7': 128 / 75,
  'augmented 6': 125 / 72,
  'minor 7': 16 / 9,
  'major 7': 15 / 8,
  'diminished 8': 48 / 25,
  'diminished octave': 48 / 25,
  'augmented 7': 125 / 64,
  'perfect 8': 2,
  octave: 2,
  'augmented 8': 25 / 12,
};
// The old app plays a ratio of 1 for an interval name it doesn't know.
const UNKNOWN_RATIO = 1;

/** The pure ratio of an old interval name, like 3/2 for `perfect 5`; 1 for a name the old app doesn't know. */
export function intervalRatio(name: string): number {
  return lookUp(INTERVAL_RATIOS, name) ?? UNKNOWN_RATIO;
}

/** An old value as text: its text or number, else empty text. */
export function asText(value: PlainValue | undefined): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

// Each old block that is only a value, and how its value reads as one of our slot values.
const LITERAL_READERS: Record<string, (value: PlainValue | undefined) => PlainValue> = {
  number: (value) => (typeof value === 'number' ? value : Number(value)),
  text: asText,
  string: asText,
  solfege: (value) => toPitchName(asText(value)),
  notename: (value) => toPitchName(asText(value)),
  // Our pitch slot reads the East Indian names, like pa, as they are.
  eastindiansolfege: (value) => toPitchName(asText(value)),
  drumname: (value) => toDrumId(asText(value)),
  effectsname: (value) => toDrumId(asText(value)),
  noisename: (value) => lookUp(NOISE_IDS, asText(value)) ?? withDashes(asText(value)),
  voicename: (value) => `sound.${withDashes(asText(value))}`,
  modename: (value) => withDashes(asText(value)),
  accidentalname: (value) => toAccidentalId(asText(value)),
  temperamentname: (value) => toTemperamentId(asText(value)),
  chordname: (value) => lookUp(CHORD_IDS, asText(value)) ?? DEFAULT_CHORD,
  invertmode: (value) => asText(value).toLowerCase(),
  filtertype: (value) => asText(value).toLowerCase(),
  oscillatortype: (value) => asText(value).toLowerCase(),
  wrapmode: asText,
  boolean: (value) => value === true || value === 'true',
};

/** True when this old block is only a value, like a number or a drum name. */
export function isLiteral(name: string): boolean {
  return Object.hasOwn(LITERAL_READERS, name) || Object.hasOwn(COLOR_HUES, name);
}

/** The value of an old literal block as one of our slot values. Undefined when it isn't one. */
export function readLiteral(name: string, value: PlainValue | undefined): PlainValue | undefined {
  return lookUp(COLOR_HUES, name) ?? lookUp(LITERAL_READERS, name)?.(value);
}
