import { fractionToText, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { graceLengths } from '../grace-notes';

const QUARTER = makeFraction(1, 4);

function lengthsOf(
  main: Fraction,
  isSlashed: boolean,
  written: (Fraction | undefined)[],
): string[] {
  return graceLengths(main, { isSlashed, written }).map(fractionToText);
}

test('a slashed grace note (acciaccatura) plays a 32nd note, or its share of half a short main note', () => {
  expect(lengthsOf(QUARTER, true, [undefined])).toEqual(['1/32']);
  expect(lengthsOf(makeFraction(1, 16), true, [undefined, undefined])).toEqual(['1/64', '1/64']);
});

test('unslashed grace notes (appoggiaturas) share half their main note, or two thirds of a dotted one', () => {
  expect(lengthsOf(QUARTER, false, [undefined])).toEqual(['1/8']);
  expect(lengthsOf(QUARTER, false, [undefined, undefined])).toEqual(['1/16', '1/16']);
  expect(lengthsOf(makeFraction(3, 8), false, [undefined])).toEqual(['1/4']);
});

test('an appoggiatura plays as written when that leaves the main note some time', () => {
  expect(lengthsOf(QUARTER, false, [makeFraction(1, 16)])).toEqual(['1/16']);
  expect(lengthsOf(QUARTER, false, [QUARTER])).toEqual(['1/8']);
});
