import type { Pitch } from './arpeggio-setup';

const SEMITONES_PER_OCTAVE = 12;
// Equal temperament with A4 at 440 Hz, the music plugin's defaults (07 §8).
const A4_HZ = 440;
const A4_SEMITONE = 57;
const LETTER_STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SOLFEGE_LETTERS: Record<string, string> = {
  do: 'c',
  re: 'd',
  mi: 'e',
  fa: 'f',
  sol: 'g',
  la: 'a',
  ti: 'b',
};
const SIGNS = /^([#♯]{0,2}|[b♭]{0,2})$/;

// Semitones above C0 of a pitch like `sol 4`, `fa# 3` or `Bb 2`; undefined when it isn't one. Solfège is fixed do.
function semitonesOf(pitch: Pitch): number | undefined {
  const lower = pitch.name.trim().toLowerCase();
  const solfege = Object.keys(SOLFEGE_LETTERS).find((name) => lower.startsWith(name));
  const letter = solfege === undefined ? lower.charAt(0) : SOLFEGE_LETTERS[solfege];
  const step = LETTER_STEPS[letter ?? ''];
  const signs = lower.slice(solfege?.length ?? 1);
  if (step === undefined || !SIGNS.test(signs)) return undefined;
  const accidental = /[#♯]/.test(signs) ? signs.length : -signs.length;
  return pitch.octave * SEMITONES_PER_OCTAVE + step + accidental;
}

/** The frequency `semitones` above a pitch, or undefined when its name isn't a pitch. */
export function hertzAbove(pitch: Pitch, semitones: number): number | undefined {
  const base = semitonesOf(pitch);
  if (base === undefined) return undefined;
  return A4_HZ * 2 ** ((base + semitones - A4_SEMITONE) / SEMITONES_PER_OCTAVE);
}
