import type { MusicPitchesService } from '../../music/services';

// A plugin's tests may not import another plugin (03 §13), so this stands in for music's pitch reader:
// plain solfège names only, in equal temperament with A4 (semitone 57) at 440 Hz.
const STEPS: Record<string, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, ti: 11 };

/** The `music.pitches` stand-in the tests use. */
export const PITCHES: MusicPitchesService = {
  semitonesOf: ({ name, octave }) => {
    const step = STEPS[name];
    return step === undefined ? undefined : octave * 12 + step;
  },
  hertzOfSemitones: (semitones) => 440 * 2 ** ((semitones - 57) / 12),
};
