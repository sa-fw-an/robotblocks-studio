import { expect, test } from 'vitest';
import { withEqualDivisions, withOctave, withStepAdded, writeRatio } from '../custom-ratios';

const OCTAVE_CENTS = 1200;
// A tritave, 3/1, in cents.
const TRITAVE_CENTS = 1200 * Math.log2(3);

function inOctave(steps: number[], octave = OCTAVE_CENTS) {
  return { steps, octave };
}

test('with no step picked, a new step goes halfway across the widest gap', () => {
  const added = withStepAdded(['1/1', '9/8', '8/5'], inOctave([0, 200, 800]), undefined);

  expect(added.added).toBe(2);
  expect(added.ratios[2]).toBe(writeRatio(2 ** (500 / 1200)));
});

test('a worked-out ratio is saved to 6 decimals, without zeros on the end', () => {
  expect(writeRatio(1.5)).toBe('1.5');
  expect(writeRatio(2 ** (1 / 12))).toBe('1.059463');
});

test('equal division from a step to itself makes a fresh octave of that many equal steps, here of 3/1', () => {
  const divided = withEqualDivisions(['1/1', '9/8'], inOctave([0, 204], TRITAVE_CENTS), {
    from: 0,
    to: 0,
    divisions: 4,
  });

  expect(divided).toEqual(['1/1', ...[1, 2, 3].map((step) => writeRatio(3 ** (step / 4)))]);
});

test('equal division between two steps puts equal steps in cents between them, keeping the rest', () => {
  const ratios = ['1/1', '9/8', '5/4', '3/2'];

  const divided = withEqualDivisions(ratios, inOctave([0, 204, 386, 702]), {
    from: 1,
    to: 3,
    divisions: 3,
  });

  const between = [204 + 166, 204 + 332].map((cents) => writeRatio(2 ** (cents / 1200)));
  expect(divided).toEqual(['1/1', '9/8', ...between, '3/2']);
});

test('equal division up to the octave divides the gap above the last step', () => {
  const divided = withEqualDivisions(['1/1', '3/2'], inOctave([0, 700]), {
    from: 1,
    to: 2,
    divisions: 2,
  });

  expect(divided).toEqual(['1/1', '3/2', writeRatio(2 ** (950 / 1200))]);
});

test('with a custom octave of 3/1, a step after the last goes halfway to 3/1, not to 2/1', () => {
  const added = withStepAdded(['1/1', '3/2'], inOctave([0, 702], TRITAVE_CENTS), 1);

  expect(added.ratios[2]).toBe(writeRatio(2 ** ((702 + (TRITAVE_CENTS - 702) / 2) / 1200)));
});

test('a new octave keeps each step at its share of the octave', () => {
  const stretched = withOctave(['1/1', '3/2'], inOctave([0, 1200 * Math.log2(1.5)]), TRITAVE_CENTS);

  expect(stretched).toEqual(['1/1', writeRatio(3 ** Math.log2(1.5))]);
});
