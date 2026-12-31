import { isPlainObject } from '@rbs/plugin-api';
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
  const semitonesOf: MusicPitchesService['semitonesOf'] = (pitch) =>
    semitoneOf(pitch, FIXED_DO_TUNING);
  const hertzOfSemitones = (semitones: number) => hertzOf(semitones, PREVIEW_A4_HZ);
  return {
    readPitch(slot) {
      if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
      const { name, octave } = slot;
      return typeof name === 'string' && typeof octave === 'number' ? { name, octave } : undefined;
    },
    semitonesOf,
    hertzOfSemitones,
    hertzOf(pitch) {
      const semitones = semitonesOf(pitch);
      return semitones === undefined ? undefined : hertzOfSemitones(semitones);
    },
  };
}
