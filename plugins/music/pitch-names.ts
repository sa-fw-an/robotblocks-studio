/** A pitch as the `music.pitch` value type holds it, like `{ name: 'sol', octave: 4 }`. Saved in this fixed form. */
export type PitchValue = { name: string; octave: number };

/** A pitch name split into its plain name and its sharps (more than 0) or flats (less than 0): `sol#` is `sol` and 1. */
export type PitchName = { base: string; accidental: number };

/** The pitch to start from before any pitch has played: G4. */
export const FIRST_PITCH: PitchValue = { name: 'sol', octave: 4 };

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
// The East Indian names of do to ti, shown for solfège; a pitch keeps its solfège name.
export const EAST_INDIAN = ['sa', 're', 'ga', 'ma', 'pa', 'dha', 'ni'];
// Semitones above C (or above do) for each of the seven names, in the same order.
export const NAME_STEPS = [0, 2, 4, 5, 7, 9, 11];

export const NOTES_PER_OCTAVE = LETTERS.length;
export const MOST_ACCIDENTALS = 2;
// A typed pitch with no octave, like `sol`, is in octave 4.
const DEFAULT_OCTAVE = 4;
// Longer text is no pitch, and reading 100,000 letters would freeze the page.
const LONGEST_PITCH_TEXT = 100;
const PITCH_WITH_OCTAVE = /^(.*?)\s*(-?\d+)$/;

// x, * and 𝄪 also read as a double sharp, and 𝄫 as a double flat.
const DOUBLE_SHARPS = ['x', '*', '𝄪'];
const DOUBLE_FLAT = '𝄫';

function readAccidental(text: string): number | undefined {
  if (DOUBLE_SHARPS.includes(text)) return MOST_ACCIDENTALS;
  if (text === DOUBLE_FLAT) return -MOST_ACCIDENTALS;
  if (text.length > MOST_ACCIDENTALS) return undefined;
  if (/^[#♯]*$/.test(text)) return text.length;
  if (/^[b♭]+$/.test(text)) return -text.length;
  return undefined;
}

// Solfège first, so `sol` isn't `sa`; then East Indian names, read as their solfège; then letters.
function findBase(lowerText: string): { base: string; typed: string } | undefined {
  const solfege = SOLFEGE.find((name) => lowerText.startsWith(name));
  if (solfege !== undefined) return { base: solfege, typed: solfege };
  const eastIndian = EAST_INDIAN.findIndex((name) => lowerText.startsWith(name));
  const eastIndianName = EAST_INDIAN[eastIndian];
  if (eastIndianName !== undefined)
    return { base: SOLFEGE[eastIndian] ?? 'do', typed: eastIndianName };
  const letter = LETTERS.find((name) => lowerText.startsWith(name.toLowerCase()));
  return letter === undefined ? undefined : { base: letter, typed: letter };
}

/** Reads a name like `sol`, `fa#`, `Bb`, `G♯`, `Cx` or the East Indian `pa`. Gives undefined when it isn't one. */
export function readPitchName(text: string): PitchName | undefined {
  const lowerText = text.trim().toLowerCase();
  const found = findBase(lowerText);
  if (found === undefined) return undefined;
  const accidental = readAccidental(lowerText.slice(found.typed.length));
  return accidental === undefined ? undefined : { base: found.base, accidental };
}

function accidentalSigns(accidental: number, sharp: string, flat: string): string {
  return accidental > 0 ? sharp.repeat(accidental) : flat.repeat(-accidental);
}

/** Semitones above C of a letter name with its sharps or flats: B♭ is 10, C♭ is -1. */
export function stepOfLetter(name: PitchName): number {
  return (NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0) + name.accidental;
}

/** The fixed form a project saves, like `fa#` or `Bb`. */
export function writePitchName(name: PitchName): string {
  return name.base + accidentalSigns(name.accidental, '#', 'b');
}

/** A pitch name as people read it, with ♯ and ♭, like `fa♯` or `B♭`. */
export function pitchNameToText(text: string): string {
  const name = readPitchName(text);
  if (name === undefined) return text;
  return `${name.base}${accidentalSigns(name.accidental, '♯', '♭')}`;
}

// The seven names each pitch-names setting shows, from C (do) up.
const NAMES_OF_STYLE: Record<string, readonly string[]> = {
  solfege: SOLFEGE,
  letters: LETTERS,
  'east-indian': EAST_INDIAN,
};

/** A pitch as people read it in a pitch-names setting's style, like `B♭ 4`, `ti♭ 4` or `ni♭ 4`. */
export function pitchToTextInStyle(pitch: PitchValue, style: string): string {
  const name = readPitchName(pitch.name);
  if (name === undefined) return pitchToText(pitch);
  const names = NAMES_OF_STYLE[style] ?? SOLFEGE;
  const base = names[letterIndexOf(name.base)] ?? name.base;
  return `${base}${accidentalSigns(name.accidental, '♯', '♭')} ${String(pitch.octave)}`;
}

/** The pitch as people read it, like `fa♯ 4`. */
export function pitchToText(pitch: PitchValue): string {
  return `${pitchNameToText(pitch.name)} ${String(pitch.octave)}`;
}

/** Reads text like `sol 4`, `G#4` or `sol` (octave 4) as a pitch in the fixed form. */
export function readPitchText(text: string): PitchValue | undefined {
  if (text.length > LONGEST_PITCH_TEXT) return undefined;
  const match = PITCH_WITH_OCTAVE.exec(text.trim());
  const nameText = match === null ? text : (match[1] ?? '');
  const octave = match === null ? DEFAULT_OCTAVE : Number(match[2]);
  const name = readPitchName(nameText);
  return name === undefined ? undefined : { name: writePitchName(name), octave };
}

/** Which of the seven names a plain name is, from 0, for a letter or a syllable alike: `G` and `sol` are 4. -1 for neither. */
export function letterIndexOf(base: string): number {
  return Math.max(LETTERS.indexOf(base), SOLFEGE.indexOf(base));
}

export function isSolfege(name: PitchName): boolean {
  return SOLFEGE.includes(name.base);
}
