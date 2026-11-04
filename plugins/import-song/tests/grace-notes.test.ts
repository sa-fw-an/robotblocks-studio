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

test('a slashed grace note (acciaccatura) plays a 32nd note', () => {
  expect(lengthsOf(QUARTER, true, [undefined])).toEqual(['1/32']);
});

test('slashed grace notes take at most half of a short main note', () => {
  expect(lengthsOf(makeFraction(1, 16), true, [undefined, undefined])).toEqual(['1/64', '1/64']);
});

test('an unslashed grace note (appoggiatura) takes half its main note', () => {
  expect(lengthsOf(QUARTER, false, [undefined])).toEqual(['1/8']);
});

test('an appoggiatura takes two thirds of a dotted main note', () => {
  expect(lengthsOf(makeFraction(3, 8), false, [undefined])).toEqual(['1/4']);
});

test('an appoggiatura plays as written when that leaves the main note some time', () => {
  expect(lengthsOf(QUARTER, false, [makeFraction(1, 16)])).toEqual(['1/16']);
  expect(lengthsOf(QUARTER, false, [QUARTER])).toEqual(['1/8']);
});

test('the half an appoggiatura group takes is shared evenly among its notes', () => {
  expect(lengthsOf(QUARTER, false, [undefined, undefined])).toEqual(['1/16', '1/16']);
});
