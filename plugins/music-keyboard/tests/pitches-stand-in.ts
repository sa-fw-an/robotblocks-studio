import type { MusicPitchesService } from '../../music/services';

// A plugin's tests may not import another plugin (03 §13), so this stands in for music's pitch reader:
// solfège or a letter, then any sharps (#) or flats (b), in equal temperament with A4 (semitone 57) at 440 Hz.
const STEPS: Record<string, number> = {
  do: 0,
  re: 2,
  mi: 4,
  fa: 5,
  sol: 7,
  la: 9,
  ti: 11,
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const NAME_AND_SIGNS = /^(do|re|mi|fa|sol|la|ti|[A-G])(#*|b*)$/;

/** The `music.pitches` stand-in the tests use. */
export const PITCHES: MusicPitchesService = {
  semitonesOf: ({ name, octave }) => {
    const [, plain = '', signs = ''] = NAME_AND_SIGNS.exec(name) ?? [];
    const step = STEPS[plain];
    if (step === undefined) return undefined;
    const accidental = signs.startsWith('#') ? signs.length : -signs.length;
    return octave * 12 + step + accidental;
  },
  hertzOfSemitones: (semitones) => 440 * 2 ** ((semitones - 57) / 12),
};
