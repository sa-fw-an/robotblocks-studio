import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import fixedInstrument from '../blocks/fixed-instrument';
import fixedNoteValue from '../blocks/fixed-note-value';
import fixedPitch from '../blocks/fixed-pitch';
import { makeFakeWorld, runBlock } from './fake-world';

test('pitch, note value and instrument have plain value blocks, so their typed values can be pulled out', () => {
  expect(fixedPitch).toMatchObject({ plain: true, slots: { value: { type: 'music.pitch' } } });
  expect(fixedNoteValue).toMatchObject({
    plain: true,
    slots: { value: { type: 'music.note-value' } },
  });
  expect(fixedInstrument).toMatchObject({
    plain: true,
    slots: { value: { type: 'sound.instrument' } },
  });
});

test('a fixed pitch gives back its pitch, for any slot that takes a pitch', () => {
  const pitch = { name: 'sol', octave: 4 };

  expect(runBlock(fixedPitch, makeFakeWorld(), { value: pitch })).toEqual(pitch);
});

test('a fixed note value gives back an exact fraction, so 1/3 stays 1/3', () => {
  expect(runBlock(fixedNoteValue, makeFakeWorld(), { value: '1/3' })).toEqual(makeFraction(1, 3));
});

test('a fixed instrument gives back its instrument name', () => {
  expect(runBlock(fixedInstrument, makeFakeWorld(), { value: 'sound.piano' })).toBe('sound.piano');
});
