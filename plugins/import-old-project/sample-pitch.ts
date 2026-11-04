import { lookUp } from './look-up';
import { toPitchName } from './old-values';

// Our sample pitch slot's note names, as plugins/sampler/center-pitch.ts lists them.
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Solfège names as letters; a letter name stays itself.
const SOLFEGE_LETTERS: Record<string, string> = {
  do: 'C',
  re: 'D',
  mi: 'E',
  fa: 'F',
  sol: 'G',
  la: 'A',
  ti: 'B',
  si: 'B',
};
const ACCIDENTAL_SHIFTS: Record<string, number> = { '#': 1, b: -1 };
const KEYS_PER_OCTAVE = 12;

/** An old pitch name, like `sol` or `re♭`, as our sample's note name, like `G` or `C#`.
 * The name part is as short as it can be, so `bb` reads as B flat. */
export function toNoteName(text: string): string | undefined {
  const match = /^([a-z]+?)(#|b)?$/.exec(toPitchName(text).toLowerCase());
  if (match === null) return undefined;
  const name = match[1] ?? '';
  const natural = NOTE_NAMES.indexOf(lookUp(SOLFEGE_LETTERS, name) ?? name.toUpperCase());
  if (natural === -1) return undefined;
  const shift = lookUp(ACCIDENTAL_SHIFTS, match[2] ?? '') ?? 0;
  return NOTE_NAMES[(natural + shift + KEYS_PER_OCTAVE) % KEYS_PER_OCTAVE];
}
