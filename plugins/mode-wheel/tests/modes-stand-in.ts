import type { NamedMode } from '../../music/services';

// Some of music's modes, in its order, as the `music.modes` service lists them (a test may not import music).
export const MODES_STAND_IN: NamedMode[] = [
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
