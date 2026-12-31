import { readPitch, splitPitchName, trueSemitones } from './read-pitch';

/** A pitch name moved by written steps, and how many octaves up (more than 0) or down it crossed. */
type SteppedName = { name: string; octaves: number };

const STEPS_PER_OCTAVE = 7;
const MOST_SIGNS = 2;
// A pitch as the score draws it: a name, an octave, and maybe cents after, like `fa♯ 4` or `E 5 +2¢`.
const NAMED_PITCH = /^(\D+?)\s*(-?\d+)(.*)$/u;

function withinOctave(place: number): number {
  return ((place % STEPS_PER_OCTAVE) + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE;
}

/** Moves a pitch name up (more than 0) or down by written steps, in the kind of names it already uses, keeping its accidental: `sol` up one is `la`, `B♭` up one is `C♭`. */
export function stepPitchName(name: string, steps: number): SteppedName | undefined {
  const split = splitPitchName(name);
  if (split === undefined) return undefined;
  const place = split.letter + steps;
  const base = split.names[withinOctave(place)] ?? '';
  return { name: `${base}${split.signs}`, octaves: Math.floor(place / STEPS_PER_OCTAVE) };
}

// The sharps (more than 0) or flats that make the letter at this place, counted in letters from C of `octave`, sound at `wanted`.
function signAt(place: number, octave: number, wanted: number, cents: number): number {
  const letterOctave = octave + Math.floor(place / STEPS_PER_OCTAVE);
  const natural = { letter: withinOctave(place), alter: 0, octave: letterOctave, cents };
  return Math.round(wanted - trueSemitones(natural));
}

function signsText(alter: number): string {
  return alter > 0 ? '♯'.repeat(alter) : '♭'.repeat(-alter);
}

/** A pitch as the score draws it, like `F 4`, moved by written steps to sound `semitones` higher: the letter follows
 * the steps and its sign makes up the semitones, so `F 4` up one step and one semitone is `G♭ 4`. A pitch in hertz stays. */
export function stepPitchText(text: string, steps: number, semitones: number): string {
  const match = NAMED_PITCH.exec(text.trim());
  const split = match === null ? undefined : splitPitchName(match[1] ?? '');
  const heard = readPitch(text);
  if (match === null || split === undefined || heard === undefined) return text;
  const wanted = trueSemitones(heard) + semitones;
  let place = split.letter + steps;
  // Past a double sharp or flat there is no sign to write, so the next letter names it.
  const firstSign = signAt(place, heard.octave, wanted, heard.cents);
  if (Math.abs(firstSign) > MOST_SIGNS) place += Math.sign(firstSign);
  const sign = signAt(place, heard.octave, wanted, heard.cents);
  const octave = heard.octave + Math.floor(place / STEPS_PER_OCTAVE);
  const base = split.names[withinOctave(place)] ?? '';
  return `${base}${signsText(sign)} ${String(octave)}${match[3] ?? ''}`;
}
