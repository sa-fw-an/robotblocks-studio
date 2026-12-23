import { edoPitchAt } from './edo-steps';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { readPitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { edoStepsOfScale, semitoneOfDegree } from './scales';
import { edoStepsOfPitch } from './tuned-hertz';

/** Where a pitch sits for walking the key's scale: semitones from C0, or steps from C0 in a mode made in a temperament like `equal-19`. */
export function placeOnScale(pitch: PitchValue, tuning: Tuning): number | undefined {
  const stepsPerOctave = edoStepsOfScale(tuning.scale);
  if (stepsPerOctave === undefined || readPitchName(pitch.name) === undefined) {
    return semitoneOf(pitch, tuning);
  }
  return edoStepsOfPitch(pitch, tuning, stepsPerOctave);
}

/** A note of the key's scale in an octave, counted up from the tonic, which is 0. */
export function pitchOfScaleNote(
  number: number,
  octave: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
): PitchValue {
  const startOfOctave = octave * tuning.scale.offsets.length;
  return pitchAtPlace(semitoneOfDegree(startOfOctave + number, tuning.scale), style, tuning);
}

/** The pitch at a place on the key's scale, counted as `placeOnScale` counts it, named in solfège or letters. */
export function pitchAtPlace(
  place: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
): PitchValue {
  const stepsPerOctave = edoStepsOfScale(tuning.scale);
  if (stepsPerOctave === undefined) return pitchFromSemitone(place, style, tuning);
  return edoPitchAt(place, style, tuning, stepsPerOctave);
}
