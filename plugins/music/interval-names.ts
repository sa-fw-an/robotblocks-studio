import { NOTES_PER_OCTAVE } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';

// Semitones in the major or perfect interval of each number, from a unison (1) to a seventh (7).
const MAJOR_OR_PERFECT_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const PERFECT_NUMBERS = [1, 4, 5];

// Written in music's own notation, the same in every language, like ♯ and ♭: P perfect, M major, m minor, A augmented, d diminished.
const PERFECT_QUALITIES: Record<number, string> = { [-1]: 'd', 0: 'P', 1: 'A' };
const MAJOR_QUALITIES: Record<number, string> = { [-2]: 'd', [-1]: 'm', 0: 'M', 1: 'A' };

/** Names an interval by its scale steps and semitones, like `P5` for 4 steps and 7 semitones. Down is the same as up. */
export function intervalName(scaleSteps: number, semitones: number): string {
  const steps = Math.abs(scaleSteps);
  const number = steps + 1;
  const simpleIndex = steps % NOTES_PER_OCTAVE;
  const octaves = Math.floor(steps / NOTES_PER_OCTAVE);
  const expected = (MAJOR_OR_PERFECT_SEMITONES[simpleIndex] ?? 0) + octaves * SEMITONES_PER_OCTAVE;
  const difference = Math.abs(semitones) - expected;
  const isPerfect = PERFECT_NUMBERS.includes(simpleIndex + 1);
  const quality = (isPerfect ? PERFECT_QUALITIES : MAJOR_QUALITIES)[difference] ?? '?';
  return `${quality}${String(number)}`;
}
