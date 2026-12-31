import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';

// A plugin's tests may not import another plugin, so this stands in for music's pitch reader:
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
  readPitch: (slot) => {
    if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
    const { name, octave } = slot;
    return typeof name === 'string' && typeof octave === 'number' ? { name, octave } : undefined;
  },
  semitonesOf: ({ name, octave }) => {
    const [, plain = '', signs = ''] = NAME_AND_SIGNS.exec(name) ?? [];
    const step = STEPS[plain];
    if (step === undefined) return undefined;
    const accidental = signs.startsWith('#') ? signs.length : -signs.length;
    return octave * 12 + step + accidental;
  },
  hertzOfSemitones: (semitones) => 440 * 2 ** ((semitones - 57) / 12),
  hertzOf: (pitch) => {
    const semitones = PITCHES.semitonesOf(pitch);
    return semitones === undefined ? undefined : PITCHES.hertzOfSemitones(semitones);
  },
};

// Music's key speller, with the project in F major: its own flat, B♭, and flats for the other black keys.
const F_MAJOR_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// With movable do on in F major, do is F: a syllable sounds 5 semitones above its fixed-do pitch.
const MOVABLE_DO_SHIFT = 5;

/** The `music.key` stand-in the tests use: the project's key setting is F major. */
export const F_MAJOR_KEY: MusicKeyService = {
  scaleNotes: () => [],
  spellPitch: () => ({ name: 'do', octave: 4 }),
  spellInProjectKey: (semitones) => ({
    name: F_MAJOR_NAMES[semitones % 12] ?? 'C',
    octave: Math.floor(semitones / 12),
  }),
  // In the letters style, as a person who picked letters reads it, like `B♭ 4`.
  pitchWordsInProjectKey: (semitones) =>
    `${(F_MAJOR_NAMES[semitones % 12] ?? 'C').replace('b', '♭')} ${String(Math.floor(semitones / 12))}`,
  listenToKeyChanges: () => () => undefined,
  spellingNow: () => '',
};

/** How many semitones above C0 a saved pitch slot plays with movable do on in F major: letters stay, solfège moves. */
export function movableDoSemitones(slot: ProjectSlotValue | undefined): number | undefined {
  const pitch = PITCHES.readPitch(slot);
  if (pitch === undefined) return undefined;
  const fixedDo = PITCHES.semitonesOf(pitch) ?? 0;
  return /^[A-G]/.test(pitch.name) ? fixedDo : fixedDo + MOVABLE_DO_SHIFT;
}
