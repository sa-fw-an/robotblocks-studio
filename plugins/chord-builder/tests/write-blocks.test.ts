import { expect, test } from 'vitest';
import { progressionBlocks } from '../write-blocks';

// Spells each pitch as its semitones above C0, so the test can read them back.
const spellAsNumber = (semitones: number) => ({ name: String(semitones), octave: 0 });
const C4 = 48;

test('the blocks start with set-key for the progression’s major key', () => {
  const [setKey] = progressionBlocks({ tonic: 'D', beats: [] }, C4 + 2, spellAsNumber);

  expect(setKey).toEqual({ name: 'music.set-key', slots: { key: 'D', mode: 'major' } });
});

test('each beat with a chord is a quarter note holding the chord’s pitches, up from the tonic', () => {
  const [, note] = progressionBlocks({ tonic: 'C', beats: ['V7'] }, C4, spellAsNumber);

  expect(note?.name).toBe('music.note');
  expect(note?.slots).toEqual({ value: '1/4' });
  expect(note?.inside?.do?.map((pitch) => pitch.slots?.pitch)).toEqual([
    { name: '55', octave: 0 },
    { name: '59', octave: 0 },
    { name: '62', octave: 0 },
    { name: '65', octave: 0 },
  ]);
});

test('an empty beat is a quarter note holding a rest', () => {
  const [, , rest] = progressionBlocks({ tonic: 'C', beats: ['I', undefined] }, C4, spellAsNumber);

  expect(rest).toEqual({
    name: 'music.note',
    slots: { value: '1/4' },
    inside: { do: [{ name: 'music.rest' }] },
  });
});
