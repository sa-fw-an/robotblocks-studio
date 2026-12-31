import { tuningOnC } from './modes-service';
import { hertzOf, semitoneOf } from './pitch-hertz';
import type { MusicPitchesService } from './services';

// Tools preview in equal temperament with A4 at 440 Hz, whatever the project's tuning.
const PREVIEW_A4_HZ = 440;

// Fixed do: do is C whatever the key, so a tool hears the same pitch its block names.
const FIXED_DO_TUNING = tuningOnC('major');

/** Makes the `music.pitches` service, which reads the pitch names in a tool's blocks. */
export function makePitchesService(): MusicPitchesService {
  return {
    semitonesOf: (pitch) => semitoneOf(pitch, FIXED_DO_TUNING),
    hertzOfSemitones: (semitones) => hertzOf(semitones, PREVIEW_A4_HZ),
  };
}
