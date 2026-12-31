import { expect, test } from 'vitest';
import { nearestNote } from '../center-pitch';

test('the note heard is the nearest one, in the octave that starts at its C', () => {
  expect(nearestNote(440)).toEqual({ pitch: 'A', octave: 4 });
  expect(nearestNote(261.63)).toEqual({ pitch: 'C', octave: 4 });
  expect(nearestNote(250)).toEqual({ pitch: 'B', octave: 3 });
});
