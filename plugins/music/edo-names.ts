import { LETTERS, NAME_STEPS } from './pitch-names';

const SEMITONES_PER_OCTAVE = 12;
// The 12 names with sharps and with flats (v3 musicutils-constants.js PITCHES2 and PITCHES).
const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

// How many steps of the octave each letter gets: its share of the 12 semitones, rounded down, then the
// steps left over go to the letters with the biggest parts left (v3 musicutils-temperament.js generateNoteNames).
function stepsPerLetter(stepsPerOctave: number): number[] {
  const shares = LETTERS.map((_letter, index) => {
    const nextStep =
      index + 1 < LETTERS.length ? (NAME_STEPS[index + 1] ?? 0) : SEMITONES_PER_OCTAVE;
    const ideal = (stepsPerOctave * (nextStep - (NAME_STEPS[index] ?? 0))) / SEMITONES_PER_OCTAVE;
    return { index, steps: Math.floor(ideal), leftOver: ideal - Math.floor(ideal) };
  });
  const spare = stepsPerOctave - shares.reduce((sum, share) => sum + share.steps, 0);
  const biggestFirst = shares.toSorted((first, second) => second.leftOver - first.leftOver);
  for (const share of biggestFirst.slice(0, spare)) share.steps += 1;
  return shares.map((share) => share.steps);
}

// A letter with n steps names them: the letter, then sharps up from it, then flats down from the next letter.
function namesOfLetter(index: number, steps: number): string[] {
  if (steps < 1) return [];
  const letter = LETTERS[index] ?? 'C';
  const nextLetter = LETTERS[(index + 1) % LETTERS.length] ?? 'C';
  const sharps = Math.ceil((steps - 1) / 2);
  const flats = Math.floor((steps - 1) / 2);
  const sharpNames = Array.from(
    { length: sharps },
    (_name, count) => letter + '♯'.repeat(count + 1),
  );
  const flatNames = Array.from(
    { length: flats },
    (_name, count) => nextLetter + '♭'.repeat(flats - count),
  );
  return [letter, ...sharpNames, ...flatNames];
}

/** The name of each step of an equal temperament with this many steps, from C, as v3 names them: 19 steps has C, C♯, D♭, D… */
export function edoNoteNames(stepsPerOctave: number): string[] {
  if (stepsPerOctave === SEMITONES_PER_OCTAVE) return SHARP_NAMES;
  if (stepsPerOctave === LETTERS.length) return LETTERS;
  // v3 gives 5 steps the pentatonic letters.
  if (stepsPerOctave === 5) return ['C', 'D', 'E', 'G', 'A'];
  const steps = stepsPerLetter(stepsPerOctave);
  return LETTERS.flatMap((_letter, index) => namesOfLetter(index, steps[index] ?? 0));
}

/** The steps above C0 of a pitch in an equal temperament, from its letter name like `E♯`: its own name's step if it has one, else its place among the 12 semitones, scaled (v3 pitchToNumber). */
export function edoStepsOf(
  pitch: { name: string; octave: number; semitone: number },
  stepsPerOctave: number,
): number {
  const own = edoNoteNames(stepsPerOctave).indexOf(pitch.name);
  if (own !== -1) return pitch.octave * stepsPerOctave + own;
  const twelfths = [SHARP_NAMES.indexOf(pitch.name), FLAT_NAMES.indexOf(pitch.name)].find(
    (index) => index !== -1,
  );
  if (twelfths !== undefined) {
    return (
      pitch.octave * stepsPerOctave + Math.round((twelfths * stepsPerOctave) / SEMITONES_PER_OCTAVE)
    );
  }
  return Math.round((pitch.semitone * stepsPerOctave) / SEMITONES_PER_OCTAVE);
}
