import { hertzOf } from './pitch-hertz';
import { letterIndexOf, NAME_STEPS, readPitchName } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';
import type { MusicPitchesService } from './services';

// Tools preview in equal temperament with A4 at 440 Hz, whatever the project's tuning (07 §8).
const PREVIEW_A4_HZ = 440;

/** Makes the `music.pitches` service, which reads the pitch names in a tool's blocks (11 §9). */
export function makePitchesService(): MusicPitchesService {
  return {
    semitonesOf(pitch) {
      const name = readPitchName(pitch.name);
      if (name === undefined) return undefined;
      // Fixed do: do is C whatever the key, so a tool hears the same pitch its block names.
      const step = NAME_STEPS[letterIndexOf(name.base)] ?? 0;
      return pitch.octave * SEMITONES_PER_OCTAVE + step + name.accidental;
    },
    hertzOfSemitones: (semitones) => hertzOf(semitones, PREVIEW_A4_HZ),
  };
}
