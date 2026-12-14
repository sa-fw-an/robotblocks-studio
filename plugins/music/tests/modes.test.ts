import { expect, test } from 'vitest';
import { MODE_NAMES, listModes, modeOffsets } from '../modes';

test('every mode is a choice, from the 7-note modes to the pentatonics and custom', () => {
  expect(MODE_NAMES).toHaveLength(45);
  expect(MODE_NAMES).toEqual(
    expect.arrayContaining(['harmonic-minor', 'whole-tone', 'hirajoshi', 'bebop', 'custom']),
  );
});

test('modes keep their steps: harmonic minor, minor blues and the minor pentatonic', () => {
  expect(modeOffsets('harmonic-minor')).toEqual([0, 2, 3, 5, 7, 8, 11]);
  expect(modeOffsets('minor-blues')).toEqual([0, 3, 5, 6, 7, 10]);
  expect(modeOffsets('minor-pentatonic')).toEqual([0, 3, 5, 7, 10]);
});

// Each scale's notes above its tonic as music theory books give them, rooted on C.
test.each([
  { mode: 'major', notes: 'C D E F G A B', semitones: [0, 2, 4, 5, 7, 9, 11] },
  { mode: 'dorian', notes: 'C D E♭ F G A B♭', semitones: [0, 2, 3, 5, 7, 9, 10] },
  { mode: 'phrygian', notes: 'C D♭ E♭ F G A♭ B♭', semitones: [0, 1, 3, 5, 7, 8, 10] },
  { mode: 'lydian', notes: 'C D E F♯ G A B', semitones: [0, 2, 4, 6, 7, 9, 11] },
  { mode: 'mixolydian', notes: 'C D E F G A B♭', semitones: [0, 2, 4, 5, 7, 9, 10] },
  { mode: 'aeolian', notes: 'C D E♭ F G A♭ B♭', semitones: [0, 2, 3, 5, 7, 8, 10] },
  { mode: 'locrian', notes: 'C D♭ E♭ F G♭ A♭ B♭', semitones: [0, 1, 3, 5, 6, 8, 10] },
  { mode: 'harmonic-major', notes: 'C D E F G A♭ B', semitones: [0, 2, 4, 5, 7, 8, 11] },
  { mode: 'harmonic-minor', notes: 'C D E♭ F G A♭ B', semitones: [0, 2, 3, 5, 7, 8, 11] },
  { mode: 'melodic-minor', notes: 'C D E♭ F G A B', semitones: [0, 2, 3, 5, 7, 9, 11] },
  { mode: 'arabic', notes: 'C D E F G♭ A♭ B♭', semitones: [0, 2, 4, 5, 6, 8, 10] },
  { mode: 'byzantine', notes: 'C D♭ E F G A♭ B', semitones: [0, 1, 4, 5, 7, 8, 11] },
  { mode: 'enigmatic', notes: 'C D♭ E F♯ G♯ A♯ B', semitones: [0, 1, 4, 6, 8, 10, 11] },
  { mode: 'hindu', notes: 'C D E F G A♭ B♭', semitones: [0, 2, 4, 5, 7, 8, 10] },
  { mode: 'hungarian', notes: 'C D E♭ F♯ G A♭ B', semitones: [0, 2, 3, 6, 7, 8, 11] },
  { mode: 'romanian-minor', notes: 'C D E♭ F♯ G A B♭', semitones: [0, 2, 3, 6, 7, 9, 10] },
  { mode: 'spanish-gypsy', notes: 'C D♭ E F G A♭ B♭', semitones: [0, 1, 4, 5, 7, 8, 10] },
  { mode: 'algerian', notes: 'C D E♭ F F♯ G A♭ B', semitones: [0, 2, 3, 5, 6, 7, 8, 11] },
  { mode: 'diminished', notes: 'C D E♭ F G♭ A♭ A B', semitones: [0, 2, 3, 5, 6, 8, 9, 11] },
  { mode: 'octatonic', notes: 'C D♭ E♭ E F♯ G A B♭', semitones: [0, 1, 3, 4, 6, 7, 9, 10] },
  { mode: 'spanish', notes: 'C D♭ E♭ E F G♭ A♭ B♭', semitones: [0, 1, 3, 4, 5, 6, 8, 10] },
  { mode: 'bebop', notes: 'C D E F G A B♭ B', semitones: [0, 2, 4, 5, 7, 9, 10, 11] },
  { mode: 'minor-blues', notes: 'C E♭ F G♭ G B♭', semitones: [0, 3, 5, 6, 7, 10] },
  { mode: 'major-blues', notes: 'C D E♭ E G A', semitones: [0, 2, 3, 4, 7, 9] },
  { mode: 'whole-tone', notes: 'C D E F♯ G♯ A♯', semitones: [0, 2, 4, 6, 8, 10] },
  { mode: 'augmented', notes: 'C D♯ E G A♭ B', semitones: [0, 3, 4, 7, 8, 11] },
  { mode: 'prometheus', notes: 'C D E F♯ A B♭', semitones: [0, 2, 4, 6, 9, 10] },
  { mode: 'major-pentatonic', notes: 'C D E G A', semitones: [0, 2, 4, 7, 9] },
  { mode: 'minor-pentatonic', notes: 'C E♭ F G B♭', semitones: [0, 3, 5, 7, 10] },
  { mode: 'egyptian', notes: 'C D F G B♭', semitones: [0, 2, 5, 7, 10] },
  { mode: 'in', notes: 'C D♭ F G A♭', semitones: [0, 1, 5, 7, 8] },
  { mode: 'chromatic', notes: 'all 12', semitones: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
])('$mode is $notes', ({ mode, semitones }) => {
  expect(modeOffsets(mode)).toEqual(semitones);
});

test('mode aliases share steps: aeolian is the natural minor, jazz minor the melodic minor', () => {
  expect(modeOffsets('aeolian')).toEqual(modeOffsets('natural-minor'));
  expect(modeOffsets('minor')).toEqual(modeOffsets('natural-minor'));
  expect(modeOffsets('jazz-minor')).toEqual(modeOffsets('melodic-minor'));
});

test('the custom mode is every semitone until define-mode makes one', () => {
  expect(modeOffsets('custom')).toHaveLength(12);
});

test('the music.modes service lists every mode in picker order, with the semitones of its notes', () => {
  const modes = listModes();

  expect(modes.map((mode) => mode.name)).toEqual(MODE_NAMES);
  expect(modes.find((mode) => mode.name === 'hirajoshi')?.semitones).toEqual([0, 1, 5, 6, 10]);
});
