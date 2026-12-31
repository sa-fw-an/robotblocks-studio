import type { BlockDefinition } from '@rbs/plugin-api';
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

test.each<{ name: string; block: BlockDefinition; value: number; answer: number }>([
  { name: 'round', block: round, value: 2.4, answer: 2 },
  { name: 'round', block: round, value: 2.5, answer: 3 },
  { name: 'round, away from zero,', block: round, value: -2.5, answer: -3 },
  { name: 'round-up', block: roundUp, value: 2.1, answer: 3 },
  { name: 'round-up', block: roundUp, value: -2.5, answer: -2 },
  { name: 'sin, in radians,', block: sin, value: Math.PI / 2, answer: 1 },
  { name: 'cos', block: cos, value: 0, answer: 1 },
  { name: 'tan', block: tan, value: Math.PI / 4, answer: 1 },
  { name: 'asin', block: asin, value: 1, answer: Math.PI / 2 },
  { name: 'acos', block: acos, value: -1, answer: Math.PI },
  { name: 'atan', block: atan, value: 1, answer: Math.PI / 4 },
  { name: 'to-degrees', block: toDegrees, value: Math.PI, answer: 180 },
  { name: 'to-radians', block: toRadians, value: 180, answer: Math.PI },
  { name: 'pi, which takes nothing,', block: piBlock, value: 0, answer: Math.PI },
  { name: 'e, which takes nothing,', block: eBlock, value: 0, answer: Math.E },
])('$name of $value is $answer', ({ block, value, answer }) => {
  expect(runBlock(block, makeFakeWorld(), { value })).toBeCloseTo(answer, 12);
});

test('asin and acos fail kindly for a number outside −1 to 1', () => {
  expect(() => runBlock(asin, makeFakeWorld(), { value: 2 })).toThrow(
    new FakeFailure('notFromMinusOneToOne', { value: 2 }),
  );
  expect(() => runBlock(acos, makeFakeWorld(), { value: -1.5 })).toThrow(
    new FakeFailure('notFromMinusOneToOne', { value: -1.5 }),
  );
});
