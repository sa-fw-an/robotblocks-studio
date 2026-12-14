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

// A temperament name like `equal19` as our dropdown id, like `equal-19`.
function toTemperamentId(text: string): string {
  return text.replace(/^equal(\d+)$/, 'equal-$1');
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
  drumname: (value) => toDrumId(asText(value)),
  effectsname: (value) => toDrumId(asText(value)),
  noisename: (value) => lookUp(NOISE_IDS, asText(value)) ?? withDashes(asText(value)),
  voicename: (value) => `sound.${withDashes(asText(value))}`,
  modename: (value) => withDashes(asText(value)),
  accidentalname: (value) => toAccidentalId(asText(value)),
  temperamentname: (value) => toTemperamentId(asText(value)),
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
