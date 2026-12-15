import { modeOffsets } from './modes';
import { hertzOf, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import type { MusicPitchesService } from './services';
import { EQUAL_TEMPERAMENT } from './temperaments';

// Tools preview in equal temperament with A4 at 440 Hz, whatever the project's tuning.
const PREVIEW_A4_HZ = 440;

// Fixed do: do is C whatever the key, so a tool hears the same pitch its block names.
const FIXED_DO_TUNING: Tuning = {
  key: { tonic: 'C', mode: 'major' },
  scale: { tonic: 0, offsets: modeOffsets('major') },
  isMovableDo: false,
  a4: PREVIEW_A4_HZ,
  temperament: EQUAL_TEMPERAMENT,
};

/** Makes the `music.pitches` service, which reads the pitch names in a tool's blocks. */
export function makePitchesService(): MusicPitchesService {
  return {
    semitonesOf: (pitch) => semitoneOf(pitch, FIXED_DO_TUNING),
    hertzOfSemitones: (semitones) => hertzOf(semitones, PREVIEW_A4_HZ),
  };
}
