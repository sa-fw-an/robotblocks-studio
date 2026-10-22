import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';

/** A temperament's base pitch, in the form music saves a pitch, like `{ name: 'C', octave: 4 }`. */
export type BasePitch = { name: string; octave: number };

/** The 12 base pitches the tool offers, as letters, in the form a project saves them. */
export const BASE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DEFAULT_BASE: BasePitch = { name: 'C', octave: 4 };
const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
// Equal temperament with A4 at 440 Hz, for hearing the steps: A is 9 semitones above C.
const A4_HZ = 440;
const A_SEMITONE = 9;
const A_OCTAVE = 4;

function naturalIndex(lowerName: string): { index: number; rest: string } | undefined {
  const solfege = SOLFEGE.findIndex((name) => lowerName.startsWith(name));
  if (solfege !== -1) return { index: solfege, rest: lowerName.slice(SOLFEGE[solfege]?.length) };
  const letter = LETTERS.indexOf(lowerName.charAt(0));
  return letter === -1 ? undefined : { index: letter, rest: lowerName.slice(1) };
}

/** Semitones above C for a pitch name like `G#`, `sol` or `Bb`, or undefined for a name it can't read. */
export function semitoneOfName(name: string): number | undefined {
  const found = naturalIndex(name.trim().toLowerCase());
  if (found === undefined) return undefined;
  const sharps = found.rest.match(/[#♯]/g)?.length ?? 0;
  const flats = found.rest.match(/[b♭]/g)?.length ?? 0;
  return (NATURAL_SEMITONES[found.index] ?? 0) + sharps - flats;
}

/** The base pitch a `set-temperament` block names, as one of the 12 letters, else C4. */
export function readBasePitch(value: ProjectSlotValue | undefined): BasePitch {
  const pitch: Record<string, unknown> = isPlainObject(value) ? value : {};
  const semitone = typeof pitch.name === 'string' ? semitoneOfName(pitch.name) : undefined;
  if (semitone === undefined || typeof pitch.octave !== 'number') return DEFAULT_BASE;
  return { name: BASE_NAMES[(semitone + 12) % 12] ?? 'C', octave: pitch.octave };
}

/** The base pitch's hertz in equal temperament, which the steps are multiplied from. */
export function baseHertz(base: BasePitch): number {
  const semitone = semitoneOfName(base.name) ?? 0;
  const fromA4 = semitone - A_SEMITONE + 12 * (base.octave - A_OCTAVE);
  return A4_HZ * 2 ** (fromA4 / 12);
}
