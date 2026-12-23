import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import acos from '../blocks/acos';
import asin from '../blocks/asin';
import atan from '../blocks/atan';
import cos from '../blocks/cos';
import eBlock from '../blocks/e';
import piBlock from '../blocks/pi';
import round from '../blocks/round';
import roundUp from '../blocks/round-up';
import sin from '../blocks/sin';
import tan from '../blocks/tan';
import toDegrees from '../blocks/to-degrees';
import toRadians from '../blocks/to-radians';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('round gives back the nearest whole number', () => {
  expect(runBlock(round, makeFakeWorld(), { value: 2.4 })).toBe(2);
  expect(runBlock(round, makeFakeWorld(), { value: 2.5 })).toBe(3);
});

test('round takes a negative half away from zero: -2.5 becomes -3', () => {
  expect(runBlock(round, makeFakeWorld(), { value: -2.5 })).toBe(-3);
});

test('round-up gives back the whole number at or above', () => {
  expect(runBlock(roundUp, makeFakeWorld(), { value: 2.1 })).toBe(3);
  expect(runBlock(roundUp, makeFakeWorld(), { value: -2.5 })).toBe(-2);
});

test('sin reads its angle in radians: half of π gives 1', () => {
  expect(runBlock(sin, makeFakeWorld(), { value: Math.PI / 2 })).toBe(1);
});

test('cos of 0 is 1', () => {
  expect(runBlock(cos, makeFakeWorld(), { value: 0 })).toBe(1);
});

test('tan of a quarter of π is about 1', () => {
  expect(runBlock(tan, makeFakeWorld(), { value: Math.PI / 4 })).toBeCloseTo(1);
});

test('asin of 1 is half of π', () => {
  expect(runBlock(asin, makeFakeWorld(), { value: 1 })).toBe(Math.PI / 2);
});

test('asin fails kindly for a number outside −1 to 1', () => {
  expect(() => runBlock(asin, makeFakeWorld(), { value: 2 })).toThrow(
    new FakeFailure('notFromMinusOneToOne', { value: 2 }),
  );
});

test('acos of -1 is π', () => {
  expect(runBlock(acos, makeFakeWorld(), { value: -1 })).toBe(Math.PI);
});

test('acos fails kindly for a number outside −1 to 1', () => {
  expect(() => runBlock(acos, makeFakeWorld(), { value: -1.5 })).toThrow(
    new FakeFailure('notFromMinusOneToOne', { value: -1.5 }),
  );
});

test('atan of 1 is a quarter of π', () => {
  expect(runBlock(atan, makeFakeWorld(), { value: 1 })).toBe(Math.PI / 4);
});

test('to-degrees turns π into 180', () => {
  expect(runBlock(toDegrees, makeFakeWorld(), { value: Math.PI })).toBe(180);
});

test('to-radians turns 180 into π', () => {
  expect(runBlock(toRadians, makeFakeWorld(), { value: 180 })).toBe(Math.PI);
});

test('pi gives back π', () => {
  expect(runBlock(piBlock, makeFakeWorld())).toBe(Math.PI);
});

test('e gives back the number e', () => {
  expect(runBlock(eBlock, makeFakeWorld())).toBe(Math.E);
});
