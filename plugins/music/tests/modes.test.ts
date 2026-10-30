import { expect, test } from 'vitest';
import { MODE_NAMES, listModes, modeOffsets } from '../modes';

test('every mode of v3 is a choice, from its 7-note modes to its pentatonics and custom', () => {
  expect(MODE_NAMES).toHaveLength(43);
  expect(MODE_NAMES).toEqual(
    expect.arrayContaining(['harmonic-minor', 'whole-tone', 'hirajoshi', 'bebop', 'custom']),
  );
});

test('v3 modes keep their steps: harmonic minor, minor blues and the minor pentatonic', () => {
  expect(modeOffsets('harmonic-minor')).toEqual([0, 2, 3, 5, 7, 8, 11]);
  expect(modeOffsets('minor-blues')).toEqual([0, 3, 5, 6, 7, 10]);
  expect(modeOffsets('minor-pentatonic')).toEqual([0, 3, 5, 7, 10]);
});

test('v3 mode aliases share steps: aeolian is the natural minor, jazz minor the melodic minor', () => {
  expect(modeOffsets('aeolian')).toEqual(modeOffsets('natural-minor'));
  expect(modeOffsets('minor')).toEqual(modeOffsets('natural-minor'));
  expect(modeOffsets('jazz-minor')).toEqual(modeOffsets('melodic-minor'));
});

test('the custom mode is every semitone until define-mode makes one, as in v3', () => {
  expect(modeOffsets('custom')).toHaveLength(12);
});

test("the music.modes service lists every mode in v3's picker order, with the semitones of its notes", () => {
  const modes = listModes();

  expect(modes.map((mode) => mode.name)).toEqual(MODE_NAMES);
  expect(modes.find((mode) => mode.name === 'hirajoshi')?.semitones).toEqual([0, 1, 5, 6, 10]);
});
