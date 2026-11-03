import { expect, test } from 'vitest';
import { readPitchName, spellPitch } from '../spell-pitch';

const SHARPS = { a4: 440, isFlat: false };
const FLATS = { a4: 440, isFlat: true };

test('solfège, letters and East Indian names are read as fixed-do letters', () => {
  expect(readPitchName('sol 4')).toEqual({ step: 'G', alter: 0, octave: 4 });
  expect(readPitchName('B♭ 3')).toEqual({ step: 'B', alter: -1, octave: 3 });
  expect(readPitchName('mi♭ 5')).toEqual({ step: 'E', alter: -1, octave: 5 });
  expect(readPitchName('pa 4')).toEqual({ step: 'G', alter: 0, octave: 4 });
});

test('a name with cents keeps its name; hertz alone has no name', () => {
  expect(readPitchName('fa♯ 4 +2¢')).toEqual({ step: 'F', alter: 1, octave: 4 });
  expect(readPitchName('440 Hz')).toBeUndefined();
});

test('a name that matches the hertz it sounded at keeps its spelling', () => {
  expect(spellPitch({ text: 'la♯ 4', hz: 466.16, isHeld: false }, FLATS)).toEqual({
    step: 'A',
    alter: 1,
    octave: 4,
  });
});

test('a pitch whose name does not match its hertz, like movable do, is named from its hertz in the key', () => {
  expect(spellPitch({ text: 'do 4', hz: 392, isHeld: false }, SHARPS)).toEqual({
    step: 'G',
    alter: 0,
    octave: 4,
  });
  expect(spellPitch({ text: '466.16 Hz', hz: 466.16, isHeld: false }, FLATS)).toEqual({
    step: 'B',
    alter: -1,
    octave: 4,
  });
  expect(spellPitch({ text: '466.16 Hz', hz: 466.16, isHeld: false }, SHARPS)).toEqual({
    step: 'A',
    alter: 1,
    octave: 4,
  });
});
