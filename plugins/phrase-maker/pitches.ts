/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }` (11 §9). */
export type Pitch = { name: string; octave: number };

/** The seven names of fixed-do solfège, from do up to ti. */
export const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
// Semitones above do (or C) for each of the seven names, in the same order.
const NAME_STEPS = [0, 2, 4, 5, 7, 9, 11];

type NameParts = { step: number; typed: string };

// Solfège first, so `do` is read as do, not as the letter D.
function findNameParts(lowerName: string): NameParts | undefined {
  const solfege = SOLFEGE.findIndex((name) => lowerName.startsWith(name));
  if (solfege >= 0) return { step: NAME_STEPS[solfege] ?? 0, typed: SOLFEGE[solfege] ?? '' };
  const letter = LETTERS.findIndex((name) => lowerName.startsWith(name));
  if (letter >= 0) return { step: NAME_STEPS[letter] ?? 0, typed: LETTERS[letter] ?? '' };
  return undefined;
}

/** The pitch's name split into its solfège name and its sign, like `fa` and `#` for `fa#` or `F#`, or undefined for a name that isn't a pitch. */
export function splitPitchName(name: string): { name: string; sign: string } | undefined {
  const lowerName = name.trim().toLowerCase();
  const parts = findNameParts(lowerName);
  if (parts === undefined) return undefined;
  const solfege = SOLFEGE[NAME_STEPS.indexOf(parts.step)] ?? '';
  return { name: solfege, sign: lowerName.slice(parts.typed.length) };
}

/** The pitch as people read it, with ♯ and ♭, like `fa♯ 4`. */
export function pitchLabel(pitch: Pitch): string {
  const name = pitch.name.replace(/#/g, '♯').replace(/(?<=.)b/g, '♭');
  return `${name} ${pitch.octave}`;
}
