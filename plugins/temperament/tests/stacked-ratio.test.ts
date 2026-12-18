import { expect, test } from 'vitest';
import { readStackRatio, withStackedRatio } from '../stacked-ratio';

const TWO_ONE = 1200;
const BARE = { steps: [0], octave: TWO_ONE };

test('stacking 3/2 eleven times from 1/1 gives the 12 Pythagorean steps as fractions', () => {
  const ratio = readStackRatio('3/2', TWO_ONE);
  if (ratio === undefined) throw new Error('3/2 should read');

  expect(withStackedRatio(['1/1'], BARE, ratio, 11)).toEqual(
    '1/1 2187/2048 9/8 19683/16384 81/64 177147/131072 729/512 3/2 6561/4096 27/16 59049/32768 243/128'.split(
      ' ',
    ),
  );
});

test('a stacked step already in the temperament is not added twice', () => {
  const ratio = readStackRatio('3/2', TWO_ONE);
  if (ratio === undefined) throw new Error('3/2 should read');

  expect(
    withStackedRatio(['1/1', '3/2'], { steps: [0, 701.955], octave: TWO_ONE }, ratio, 1),
  ).toEqual(['1/1', '3/2']);
});

test('with an octave of 3/1 a stacked ratio is folded into it in cents, as a decimal', () => {
  const ratio = readStackRatio('2/1', 1200 * Math.log2(3));
  if (ratio === undefined) throw new Error('2/1 should read below 3/1');

  expect(withStackedRatio(['1/1'], { steps: [0], octave: 1200 * Math.log2(3) }, ratio, 2)).toEqual([
    '1/1',
    '1.333333',
    '2',
  ]);
});

test('a ratio at or below 1/1, at or above the octave, or not a ratio is refused', () => {
  expect(readStackRatio('1/1', TWO_ONE)).toBeUndefined();
  expect(readStackRatio('2/3', TWO_ONE)).toBeUndefined();
  expect(readStackRatio('2/1', TWO_ONE)).toBeUndefined();
  expect(readStackRatio('fifth', TWO_ONE)).toBeUndefined();
});
