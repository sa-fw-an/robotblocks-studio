import { modeOffsets } from './modes';
import { SOLFEGE, writePitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE, tonicStep, withinOctave } from './scales';
import type { Key, Scale } from './scales';

// With movable do, the tonic of each church mode takes its own syllable: la in minor, re in dorian (v3 MOVABLE_TONIC_DEGREE).
const TONIC_SYLLABLE: Record<string, number> = {
  dorian: 1,
  phrygian: 2,
  lydian: 3,
  mixolydian: 4,
  minor: 5,
  aeolian: 5,
  locrian: 6,
};
// v3 sets a do from F♯ to B an octave down, "since going down is closer than going up" (v3 getNoteFromSolfege).
const HIGHEST_DO_IN_OCTAVE = 5;
const NOTES_IN_SOLFEGE = 7;

// A mode without 7 notes follows the major scale. Syllables go up from do, so E phrygian's mi 4 is E4, as in C major.
/** Semitones above C0 of each syllable, do to ti, in octave 0 with movable do on. */
export function movableSyllableSteps(key: Key, scale: Scale): number[] {
  const offsets = scale.offsets.length === NOTES_IN_SOLFEGE ? scale.offsets : modeOffsets('major');
  const doDegree = (NOTES_IN_SOLFEGE - (TONIC_SYLLABLE[key.mode] ?? 0)) % NOTES_IN_SOLFEGE;
  const doAboveTonic = offsets[doDegree] ?? 0;
  const doInOctave = withinOctave(tonicStep(key) + doAboveTonic);
  const doStep = doInOctave > HIGHEST_DO_IN_OCTAVE ? doInOctave - SEMITONES_PER_OCTAVE : doInOctave;
  return SOLFEGE.map((_syllable, syllable) => {
    const degree = (doDegree + syllable) % NOTES_IN_SOLFEGE;
    return doStep + withinOctave((offsets[degree] ?? 0) - doAboveTonic);
  });
}

/** Names a semitone count in movable solfège: a syllable as it is if one fits, else one with a sharp or flat. */
export function movableSolfege(
  semitone: number,
  steps: readonly number[],
  isSpelledWithFlats: boolean,
): PitchValue {
  const nearest = isSpelledWithFlats ? -1 : 1;
  for (const accidental of [0, nearest, -nearest, 2 * nearest, -2 * nearest]) {
    const index = steps.findIndex(
      (step) => (semitone - accidental - step) % SEMITONES_PER_OCTAVE === 0,
    );
    if (index !== -1) {
      const octave = (semitone - accidental - (steps[index] ?? 0)) / SEMITONES_PER_OCTAVE;
      return { name: writePitchName({ base: SOLFEGE[index] ?? 'do', accidental }), octave };
    }
  }
  return { name: 'do', octave: Math.floor(semitone / SEMITONES_PER_OCTAVE) };
}
