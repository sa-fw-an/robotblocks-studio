/** A pitch as a staff writes it: its letter as a step above C (C is 0, B is 6), its sharps (more than 0) or flats (less than 0), its octave, and how many cents it is off that name. */
export type StaffPitch = { letter: number; alter: number; octave: number; cents: number };

const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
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
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
const A4_HERTZ = 440;
const A4_SEMITONES_ABOVE_C0 = 57;

// Music writes a pitch as its name, octave and maybe cents, like `fa♯ 4` or `E 5 +2¢`, or as hertz, like `440 Hz`.
const NAMED_PITCH = /^(\D+?)\s*(-?\d+)(?:\s*([+-]\d+(?:\.\d+)?)¢)?$/u;
const HERTZ_PITCH = /^(\d+(?:\.\d+)?)\s*Hz$/;

// Solfège first, so `sol` isn't read as `sa`, then East Indian names, then letters.
function readLetter(name: string): { letter: number; signs: string } | undefined {
  for (const names of [SOLFEGE, EAST_INDIAN, LETTERS]) {
    const letter = names.findIndex((start) => name.startsWith(start));
    const found = names[letter];
    if (found !== undefined) return { letter, signs: name.slice(found.length) };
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
  const found = readLetter((match[1] ?? '').toLowerCase());
  const alter = found === undefined ? undefined : readSigns(found.signs);
  if (found === undefined || alter === undefined) return undefined;
  return { letter: found.letter, alter, octave: Number(match[2]), cents: Number(match[3] ?? 0) };
}

// A pitch in hertz is written as the nearest equal-tempered key, spelled with sharps.
function readHertz(hertz: number): StaffPitch {
  const semitones = A4_SEMITONES_ABOVE_C0 + SEMITONES_PER_OCTAVE * Math.log2(hertz / A4_HERTZ);
  const nearest = Math.round(semitones);
  const inOctave = ((nearest % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const [letter = 0, alter = 0] = SHARP_SPELLING[inOctave] ?? [];
  const octave = Math.floor(nearest / SEMITONES_PER_OCTAVE);
  return { letter, alter, octave, cents: Math.round((semitones - nearest) * CENTS_PER_SEMITONE) };
}

/** Reads a pitch as music names it in `music.notePlayed`; undefined for text that is no pitch. */
export function readPitch(text: string): StaffPitch | undefined {
  const trimmed = text.trim();
  const hertz = HERTZ_PITCH.exec(trimmed);
  if (hertz !== null) return readHertz(Number(hertz[1]));
  const named = NAMED_PITCH.exec(trimmed);
  return named === null ? undefined : readNamedPitch(named);
}
