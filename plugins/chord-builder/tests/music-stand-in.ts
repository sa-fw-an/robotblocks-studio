import type { MusicKeyService, MusicPitchesService } from '../../music/services';

// A plugin's tests may not import another plugin, so these stand in for music's services:
// letters with one sharp or flat, in equal temperament with A4 (semitone 57) at 440 Hz.
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** The `music.pitches` stand-in the tests use. */
export const PITCHES: MusicPitchesService = {
  semitonesOf: ({ name, octave }) => {
    const step = STEPS[name.charAt(0)];
    if (step === undefined) return undefined;
    const sign = name.slice(1);
    const accidental = sign === '#' ? 1 : sign === 'b' ? -1 : 0;
    return octave * 12 + step + accidental;
  },
  hertzOfSemitones: (semitones) => 440 * 2 ** ((semitones - 57) / 12),
};

/** The `music.key` stand-in the tests use: it spells every pitch with sharps, whatever the key. */
export const KEY: MusicKeyService = {
  scaleNotes: () => [],
  spellPitch: (semitones) => ({
    name: SHARP_NAMES[semitones % 12] ?? 'C',
    octave: Math.floor(semitones / 12),
  }),
  spellInProjectKey: () => ({ name: 'C', octave: 4 }),
  pitchWordsInProjectKey: () => '',
  listenToKeyChanges: () => () => undefined,
  spellingNow: () => '',
};
