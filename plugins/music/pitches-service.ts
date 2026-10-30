import { hertzOf } from './pitch-hertz';
import { LETTERS, NAME_STEPS, readPitchName, SOLFEGE } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';
import type { MusicPitchesService } from './services';

// Tools preview in equal temperament with A4 at 440 Hz, as v3's widgets do, whatever the project's tuning (07 §8).
const PREVIEW_A4_HZ = 440;

// Fixed do: do is C whatever the key, so a tool hears the same pitch its block names.
function stepOfBase(base: string): number {
  const syllable = SOLFEGE.indexOf(base);
  return NAME_STEPS[syllable === -1 ? LETTERS.indexOf(base) : syllable] ?? 0;
}

/** Makes the `music.pitches` service, which reads the pitch names in a tool's blocks (11 §9). */
export function makePitchesService(): MusicPitchesService {
  return {
    semitonesOf(pitch) {
      const name = readPitchName(pitch.name);
      if (name === undefined) return undefined;
      return pitch.octave * SEMITONES_PER_OCTAVE + stepOfBase(name.base) + name.accidental;
    },
    hertzOfSemitones: (semitones) => hertzOf(semitones, PREVIEW_A4_HZ),
  };
}
