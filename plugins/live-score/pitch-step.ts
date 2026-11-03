import { EAST_INDIAN, SOLFEGE } from './read-pitch';

/** A pitch name moved by written steps, and how many octaves up (more than 0) or down it crossed. */
type SteppedName = { name: string; octaves: number };

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STEPS_PER_OCTAVE = 7;
// Solfège first, so `sol` isn't read as `sa`, then East Indian names, then letters, as music reads names.
const NAME_KINDS = [SOLFEGE, EAST_INDIAN, LETTERS];
// A pitch as the score draws it: a name, an octave, and maybe cents after, like `fa♯ 4` or `E 5 +2¢`.
const NAMED_PITCH = /^(\D+?)\s*(-?\d+)(.*)$/u;

function splitName(name: string) {
  const lowerName = name.toLowerCase();
  for (const names of NAME_KINDS) {
    const index = names.findIndex((base) => lowerName.startsWith(base.toLowerCase()));
    const base = names[index];
    if (base !== undefined) return { names, index, accidental: name.slice(base.length) };
  }
  return undefined;
}

/** Moves a pitch name up (more than 0) or down by written steps, in the kind of names it already uses, keeping its accidental: `sol` up one is `la`, `B♭` up one is `C♭`. */
export function stepPitchName(name: string, steps: number): SteppedName | undefined {
  const split = splitName(name);
  if (split === undefined) return undefined;
  const place = split.index + steps;
  const index = ((place % STEPS_PER_OCTAVE) + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE;
  const base = split.names[index] ?? '';
  return { name: `${base}${split.accidental}`, octaves: Math.floor(place / STEPS_PER_OCTAVE) };
}

/** A pitch as the score draws it, like `ti 4`, moved by written steps, like `do 5`. A pitch in hertz stays as it is. */
export function stepPitchText(text: string, steps: number): string {
  const match = NAMED_PITCH.exec(text.trim());
  const stepped = match === null ? undefined : stepPitchName(match[1] ?? '', steps);
  if (match === null || stepped === undefined) return text;
  const octave = Number(match[2]) + stepped.octaves;
  return `${stepped.name} ${String(octave)}${match[3] ?? ''}`;
}
