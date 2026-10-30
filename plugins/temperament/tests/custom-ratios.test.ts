import { expect, test } from 'vitest';
import { withEqualDivisions, withOctave, withStepAdded, writeRatio } from '../custom-ratios';

const OCTAVE_CENTS = 1200;
// A tritave, 3/1, in cents.
const TRITAVE_CENTS = 1200 * Math.log2(3);

function inOctave(steps: number[], octave = OCTAVE_CENTS) {
  return { steps, octave };
}

test('with no step picked, a new step goes halfway across the widest gap, as in v3', () => {
  const added = withStepAdded(['1/1', '9/8', '8/5'], inOctave([0, 200, 800]), undefined);

  expect(added.added).toBe(2);
  expect(added.ratios[2]).toBe(writeRatio(2 ** (500 / 1200)));
});

test('a step added after the last one goes halfway to the octave', () => {
  const added = withStepAdded(['1/1', '3/2'], inOctave([0, 702]), 1);

  expect(added.ratios).toEqual(['1/1', '3/2', writeRatio(2 ** (951 / 1200))]);
});

test('a worked-out ratio is saved to 6 decimals, without zeros on the end', () => {
  expect(writeRatio(1.5)).toBe('1.5');
  expect(writeRatio(2 ** (1 / 12))).toBe('1.059463');
});

test('equal division from a step to itself makes a fresh equal octave of that many steps, as in v3', () => {
  const divided = withEqualDivisions(['1/1', '9/8'], inOctave([0, 204]), {
    from: 0,
    to: 0,
    divisions: 5,
  });

  expect(divided).toEqual([
    '1/1',
    ...[240, 480, 720, 960].map((cents) => writeRatio(2 ** (cents / 1200))),
  ]);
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

test('with a custom octave of 3/1, a fresh equal division divides 3/1 into equal steps', () => {
  const divided = withEqualDivisions(['1/1'], inOctave([0], TRITAVE_CENTS), {
    from: 0,
    to: 0,
    divisions: 13,
  });

  expect(divided).toHaveLength(13);
  expect(divided[1]).toBe(writeRatio(3 ** (1 / 13)));
});

test('a new octave keeps each step at its share of the octave, as v3 octave space does', () => {
  const stretched = withOctave(['1/1', '3/2'], inOctave([0, 1200 * Math.log2(1.5)]), TRITAVE_CENTS);

  expect(stretched).toEqual(['1/1', writeRatio(3 ** Math.log2(1.5))]);
});
