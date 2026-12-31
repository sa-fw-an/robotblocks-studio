/** A pitch as a staff writes it: its letter as a step above C (C is 0, B is 6), its sharps (more than 0) or flats (less than 0), its octave, and how many cents it is off that name. */
export type StaffPitch = { letter: number; alter: number; octave: number; cents: number };

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const EAST_INDIAN = ['sa', 're', 'ga', 'ma', 'pa', 'dha', 'ni'];
const ALTER_OF_SIGN: Record<string, number> = {
  '♯': 1,
  '#': 1,
  '♭': -1,
  b: -1,
  '𝄪': 2,
  x: 2,
  '𝄫': -2,
};
// Each of the 12 semitones above C as a letter and a sharp, as a staff spells a pitch given in hertz.
const SHARP_SPELLING = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [2, 0],
  [3, 0],
  [3, 1],
  [4, 0],
  [4, 1],
  [5, 0],
  [5, 1],
  [6, 0],
];
// Semitones above C for each letter, C to B.
const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
const A4_SEMITONES_ABOVE_C0 = 57;

// Music writes a pitch as its name, octave and maybe cents, like `fa♯ 4` or `E 5 +2¢`, or as hertz, like `440 Hz`.
const NAMED_PITCH = /^(\D+?)\s*(-?\d+)(?:\s*([+-]\d+(?:\.\d+)?)¢)?$/u;
const HERTZ_PITCH = /^(\d+(?:\.\d+)?)\s*Hz$/;

// Solfège first, so `sol` isn't read as `sa`, then East Indian names, then letters, as music reads names.
/** Splits a pitch's name into its letter, as a step above C, the kind of names it is from, and its sharps or flats. */
export function splitPitchName(name: string) {
  const lowerName = name.toLowerCase();
  for (const names of [SOLFEGE, EAST_INDIAN, LETTERS]) {
    const letter = names.findIndex((start) => lowerName.startsWith(start.toLowerCase()));
    const found = names[letter];
    if (found !== undefined) return { names, letter, signs: name.slice(found.length) };
  }
  return undefined;
}

function readSigns(signs: string): number | undefined {
  let alter = 0;
  for (const sign of signs) {
    const change = ALTER_OF_SIGN[sign];
    if (change === undefined) return undefined;
    alter += change;
  }
  return alter;
}

function readNamedPitch(match: RegExpExecArray): StaffPitch | undefined {
  const found = splitPitchName(match[1] ?? '');
  const alter = found === undefined ? undefined : readSigns(found.signs.toLowerCase());
  if (found === undefined || alter === undefined) return undefined;
  return { letter: found.letter, alter, octave: Number(match[2]), cents: Number(match[3] ?? 0) };
}

/** The key this many semitones above C0, spelled with a sharp when it is a black key, with no cents. */
export function spellKey(semitones: number): StaffPitch {
  const inOctave =
    ((semitones % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const [letter = 0, alter = 0] = SHARP_SPELLING[inOctave] ?? [];
  return { letter, alter, octave: Math.floor(semitones / SEMITONES_PER_OCTAVE), cents: 0 };
}

/** How high a pitch really sounds, in semitones above C0 in equal temperament, cents included. */
export function trueSemitones(pitch: StaffPitch): number {
  const letterSemitones = LETTER_SEMITONES[pitch.letter] ?? 0;
  const keySemitones = pitch.octave * SEMITONES_PER_OCTAVE + letterSemitones + pitch.alter;
  return keySemitones + pitch.cents / CENTS_PER_SEMITONE;
}

/** How high a pitch of this many hertz sounds, in semitones above C0, against the project's A4. */
export function hertzToSemitones(hertz: number, a4: number): number {
  return A4_SEMITONES_ABOVE_C0 + SEMITONES_PER_OCTAVE * Math.log2(hertz / a4);
}

// Text like `440 Hz` only names a nearest key; the roll places it by the hertz music sends with it.
const A4_OF_HERTZ_TEXT = 440;

// A pitch in hertz is written as the nearest equal-tempered key, spelled with sharps.
function readHertz(hertz: number): StaffPitch {
  const semitones = hertzToSemitones(hertz, A4_OF_HERTZ_TEXT);
  const nearest = Math.round(semitones);
  const cents = Math.round((semitones - nearest) * CENTS_PER_SEMITONE);
  return { ...spellKey(nearest), cents };
}

/** Reads a pitch as music names it in `music.notePlayed`; undefined for text that is no pitch. */
export function readPitch(text: string): StaffPitch | undefined {
  const trimmed = text.trim();
  const hertz = HERTZ_PITCH.exec(trimmed);
  if (hertz !== null) return readHertz(Number(hertz[1]));
  const named = NAMED_PITCH.exec(trimmed);
  return named === null ? undefined : readNamedPitch(named);
}
