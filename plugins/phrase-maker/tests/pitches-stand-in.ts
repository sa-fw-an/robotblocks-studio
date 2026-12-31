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
  readPitch: () => undefined,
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
// The same pitches as music shows them in the app's default pitch names, solfège.
const F_MAJOR_WORDS = [
  'do',
  're♭',
  're',
  'mi♭',
  'mi',
  'fa',
  'sol♭',
  'sol',
  'la♭',
  'la',
  'ti♭',
  'ti',
];
// In G major music spells the black keys with sharps, F♯ being the key's own.
const G_MAJOR_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const G_MAJOR_WORDS = [
  'do',
  'do♯',
  're',
  're♯',
  'mi',
  'fa',
  'fa♯',
  'sol',
  'sol♯',
  'la',
  'la♯',
  'ti',
];
// In G♭ major music spells B as C♭, the key's own fourth.
const G_FLAT_MAJOR_NAMES = [...F_MAJOR_NAMES.slice(0, 11), 'Cb'];
const G_FLAT_MAJOR_WORDS = [...F_MAJOR_WORDS.slice(0, 11), 'do♭'];
// In C♯ major music spells C as B♯, the key's own seventh, and F as E♯.
const C_SHARP_MAJOR_NAMES = ['B#', 'C#', 'D', 'D#', 'E', 'E#', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const C_SHARP_MAJOR_WORDS = [
  'ti♯',
  'do♯',
  're',
  're♯',
  'mi',
  'mi♯',
  'fa♯',
  'sol',
  'sol♯',
  'la',
  'la♯',
  'ti',
];
// With movable do on in F major, do is F: a syllable sounds 5 semitones above its fixed-do pitch.
const MOVABLE_DO_SHIFT = 5;

// C♭ is written in the octave above the B it sounds as (semitone 47 is C♭ 4), and B♯ in the
// octave below the C it sounds as (semitone 60 is B♯ 4).
function octaveOf(name: string, semitones: number): number {
  const octave = Math.floor(semitones / 12);
  if (name === 'Cb') return octave + 1;
  return name === 'B#' ? octave - 1 : octave;
}

function keyStandIn(names: readonly string[], words: readonly string[]): MusicKeyService {
  const nameOf = (semitones: number) => names[semitones % 12] ?? 'C';
  return {
    scaleNotes: () => [],
    spellPitch: () => ({ name: 'do', octave: 4 }),
    spellInProjectKey: (semitones) => ({
      name: nameOf(semitones),
      octave: octaveOf(nameOf(semitones), semitones),
    }),
    pitchWordsInProjectKey: (semitones) =>
      `${words[semitones % 12] ?? 'do'} ${String(octaveOf(nameOf(semitones), semitones))}`,
    listenToKeyChanges: () => () => undefined,
    spellingNow: () => '',
  };
}

/** The `music.key` stand-in the tests use: the project's key setting is F major. */
export const F_MAJOR_KEY = keyStandIn(F_MAJOR_NAMES, F_MAJOR_WORDS);

/** The `music.key` stand-in for a project in G major. */
export const G_MAJOR_KEY = keyStandIn(G_MAJOR_NAMES, G_MAJOR_WORDS);

/** The `music.key` stand-in for a project in C major: its white keys keep their own letters, its black keys take sharps. */
export const C_MAJOR_KEY = keyStandIn(G_MAJOR_NAMES, G_MAJOR_WORDS);

/** The `music.key` stand-in for a project in G♭ major, where B is written C♭. */
export const G_FLAT_MAJOR_KEY = keyStandIn(G_FLAT_MAJOR_NAMES, G_FLAT_MAJOR_WORDS);

/** The `music.key` stand-in for a project in C♯ major, where C is written B♯. */
export const C_SHARP_MAJOR_KEY = keyStandIn(C_SHARP_MAJOR_NAMES, C_SHARP_MAJOR_WORDS);

/** How many semitones above C0 a saved pitch plays with movable do on in F major: letters stay, solfège moves. */
export function movableDoSemitones(pitch: { name: string; octave: number }): number | undefined {
  const fixedDo = PITCHES.semitonesOf(pitch);
  if (fixedDo === undefined) return undefined;
  return /^[A-G]/.test(pitch.name) ? fixedDo : fixedDo + MOVABLE_DO_SHIFT;
}

/** A `music.key` stand-in in G major whose key changes to F major while a tool is open, as an edit to the key setting does. */
export function changingKey() {
  let keyNow = G_MAJOR_KEY;
  const redraws = new Set<() => void>();
  const key: MusicKeyService = {
    scaleNotes: (count) => keyNow.scaleNotes(count),
    spellPitch: (semitones, tonic) => keyNow.spellPitch(semitones, tonic),
    spellInProjectKey: (semitones) => keyNow.spellInProjectKey(semitones),
    pitchWordsInProjectKey: (semitones) => keyNow.pitchWordsInProjectKey(semitones),
    listenToKeyChanges: (redraw) => {
      redraws.add(redraw);
      return () => redraws.delete(redraw);
    },
    spellingNow: () => (keyNow === G_MAJOR_KEY ? 'G major' : 'F major'),
  };
  const changeToFMajor = () => {
    keyNow = F_MAJOR_KEY;
    redraws.forEach((redraw) => {
      redraw();
    });
  };
  return { key, changeToFMajor };
}
