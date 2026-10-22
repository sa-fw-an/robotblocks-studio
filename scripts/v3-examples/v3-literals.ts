import type { Plain } from './read-v3-file.ts';

// v3 writes sharps and flats as signs; our pitch and key values write them as # and b.
const ACCIDENTAL_SIGNS: [string, string][] = [
  ['𝄪', '##'],
  ['𝄫', 'bb'],
  ['♯', '#'],
  ['♭', 'b'],
];

// v3's drum names that aren't simply our kit id with dashes for spaces.
const DRUM_IDS: Record<string, string> = {
  'kick drum': 'kick',
  'snare drum': 'snare',
  'snare-drum': 'snare',
  'tom tom': 'tom',
  'floor tom tom': 'floor-tom',
  'japanese drum': 'taiko',
};

// v3's colour value blocks, as the hues our colour slots read (11 §7.1).
const COLOR_HUES: Record<string, number> = {
  red: 0,
  orange: 10,
  yellow: 20,
  green: 40,
  blue: 70,
  purple: 90,
};

function withDashes(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, '-');
}

/** A v3 pitch name like `sol♯` or `B♭` in our fixed form, like `sol#` or `Bb`. */
export function toPitchName(text: string): string {
  let name = text.trim();
  for (const [sign, letters] of ACCIDENTAL_SIGNS) name = name.replaceAll(sign, letters);
  return name;
}

/** A v3 drum name like `kick drum` as our kit id, like `kick`. */
function toDrumId(text: string): string {
  return DRUM_IDS[text] ?? withDashes(text);
}

/** A v3 accidental name like `sharp ♯` as our dropdown id, like `sharp`. */
function toAccidentalId(text: string): string {
  return withDashes(text.replace(/[^a-z\s]/gi, ''));
}

/** A v3 interval name like `major 7` as our dropdown id, like `major-7`. */
export function toIntervalId(text: string): string {
  return withDashes(text);
}

/** A v3 temperament name like `equal19` as our dropdown id, like `equal-19`. */
function toTemperamentId(text: string): string {
  return text.replace(/^equal(\d+)$/, 'equal-$1');
}

/** A v3 value as text: its text or number, else empty text. */
export function asText(value: Plain | undefined): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

// Each v3 value block that is only a value, and how its value reads as one of our slot values.
const LITERAL_READERS: Record<string, (value: Plain | undefined) => Plain> = {
  number: (value) => (typeof value === 'number' ? value : Number(value)),
  text: asText,
  string: asText,
  solfege: (value) => toPitchName(asText(value)),
  notename: (value) => toPitchName(asText(value)),
  drumname: (value) => toDrumId(asText(value)),
  effectsname: (value) => toDrumId(asText(value)),
  voicename: (value) => `sound.${withDashes(asText(value))}`,
  modename: (value) => withDashes(asText(value)),
  accidentalname: (value) => toAccidentalId(asText(value)),
  temperamentname: (value) => toTemperamentId(asText(value)),
  wrapmode: asText,
  boolean: (value) => value === true || value === 'true',
};

/** True when this v3 block is only a value, like a number or a drum name. */
export function isLiteral(name: string): boolean {
  return name in LITERAL_READERS || name in COLOR_HUES;
}

/** The value of a v3 literal block as one of our slot values. */
export function readLiteral(name: string, value: Plain | undefined): Plain {
  const hue = COLOR_HUES[name];
  if (hue !== undefined) return hue;
  const reader = LITERAL_READERS[name];
  if (reader === undefined) throw new Error(`${name} is not a v3 literal block`);
  return reader(value);
}
