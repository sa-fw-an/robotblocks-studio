import { expect, test } from 'vitest';
import { printedPitchText } from '../printed-pitch';
import { makeFakeWorld } from './fake-world';

test('a pitch prints as letter and octave: do 4 is C4, fa♯ 4 is F♯4, sol♭ 4 is G♭4', () => {
  const world = makeFakeWorld();

  const texts = [
    { name: 'do', octave: 4 },
    { name: 'fa#', octave: 4 },
    { name: 'solb', octave: 4 },
    { name: 'Bb', octave: 3 },
  ].map((value) => printedPitchText(world.ctx, value));

  expect(texts).toEqual(['C4', 'F♯4', 'G♭4', 'B♭3']);
  expect(printedPitchText(world.ctx, { hue: 10 })).toBeUndefined();
});
