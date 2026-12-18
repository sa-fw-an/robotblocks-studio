import type {
  ModeInSteps,
  MusicModesService,
  MusicTuningService,
  NamedMode,
} from '../../music/services';

// Some of music's modes, in its order, as the `music.modes` service lists them (a test may not import music).
const MODES_STAND_IN: NamedMode[] = [
  { name: 'major', semitones: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'minor', semitones: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'dorian', semitones: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'phrygian', semitones: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'lydian', semitones: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'mixolydian', semitones: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'locrian', semitones: [0, 1, 3, 5, 6, 8, 10] },
  { name: 'natural-minor', semitones: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'major-pentatonic', semitones: [0, 2, 4, 7, 9] },
  { name: 'hirajoshi', semitones: [0, 1, 5, 6, 10] },
];

// Music counts these by fifths; in 19 steps a whole step is 3 and a half step 2.
const IN_19: Record<string, number[]> = {
  major: [0, 3, 6, 8, 11, 14, 17],
  minor: [0, 3, 5, 8, 11, 13, 16],
  dorian: [0, 3, 5, 8, 11, 14, 16],
};

/** The modes in 12 steps, or the few above in 19 steps. */
export function modesInSteps(stepsPerOctave: number): ModeInSteps[] {
  if (stepsPerOctave === 12) {
    return MODES_STAND_IN.map(({ name, semitones }) => ({
      name,
      steps: semitones,
      stepsPerOctave,
    }));
  }
  if (stepsPerOctave !== 19) return [];
  return Object.entries(IN_19).map(([name, steps]) => ({ name, steps, stepsPerOctave }));
}

// 1/3-comma meantone has 19 named notes, so major counts its own steps there.
const MEANTONE_THIRD_NAMES = 'C C# Db D D# Eb E E# F F# Gb G G# Ab A A# Bb B B#'.split(' ');
const JUST_NAMES = 'C Db D Eb E F F# G Ab A Bb B'.split(' ');
// Just intonation's ratios above C, from C4 at 264 Hz as music plays it.
const JUST_RATIOS = [
  1,
  16 / 15,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  45 / 32,
  3 / 2,
  8 / 5,
  5 / 3,
  9 / 5,
  15 / 8,
];
const JUST_C4_HZ = 264;

function modesInTemperament(temperament: string): ModeInSteps[] {
  if (temperament !== 'meantone-third') return modesInSteps(12);
  return [{ name: 'major', steps: [0, 3, 6, 8, 11, 14, 17], stepsPerOctave: 19 }];
}

/** The `music.tuning` service as music gives it, for equal temperament, just intonation and 1/3-comma meantone. */
export const TUNING_SERVICE_STAND_IN: Pick<
  MusicTuningService,
  'temperamentNames' | 'ratiosOf' | 'baseHertz'
> = {
  temperamentNames: () => ['equal', 'just', 'equal-19', 'meantone-third', 'custom'],
  ratiosOf: (name) => {
    if (name === 'just') return JUST_RATIOS;
    if (name === 'meantone-third')
      return MEANTONE_THIRD_NAMES.map((_name, step) => 2 ** (step / 19));
    return undefined;
  },
  baseHertz: (name) => (name === 'just' ? JUST_C4_HZ : 261.63),
};

/** The `music.modes` service as music gives it, for these modes. */
export const MODES_SERVICE_STAND_IN: MusicModesService = {
  listModes: () => MODES_STAND_IN,
  listModesInSteps: modesInSteps,
  listEqualTemperaments: () =>
    [5, 7, 12, 17, 19, 31].map((stepsPerOctave) => ({
      temperament: stepsPerOctave === 12 ? 'equal' : `equal-${String(stepsPerOctave)}`,
      stepsPerOctave,
    })),
  listModesInTemperament: modesInTemperament,
  stepNames: (temperament) => {
    if (temperament === 'just') return JUST_NAMES;
    return temperament === 'meantone-third' ? MEANTONE_THIRD_NAMES : undefined;
  },
};
