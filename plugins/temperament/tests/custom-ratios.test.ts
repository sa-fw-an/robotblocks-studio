import { expect, test } from 'vitest';
import { withStepAdded, writeRatio } from '../custom-ratios';

test('with no step picked, a new step goes halfway across the widest gap, as in v3', () => {
  const added = withStepAdded(['1/1', '9/8', '8/5'], [0, 200, 800], undefined);

  expect(added.added).toBe(2);
  expect(added.ratios[2]).toBe(writeRatio(2 ** (500 / 1200)));
});

test('a step added after the last one goes halfway to the octave', () => {
  const added = withStepAdded(['1/1', '3/2'], [0, 702], 1);

  expect(added.ratios).toEqual(['1/1', '3/2', writeRatio(2 ** (951 / 1200))]);
});

test('a worked-out ratio is saved to 6 decimals, without zeros on the end', () => {
  expect(writeRatio(1.5)).toBe('1.5');
  expect(writeRatio(2 ** (1 / 12))).toBe('1.059463');
});
