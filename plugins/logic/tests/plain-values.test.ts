import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import fraction from '../blocks/fraction';
import numberBlock from '../blocks/number';
import text from '../blocks/text';
import yesNo from '../blocks/yes-no';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('number, fraction, text and yes/no are plain value blocks, so a typed value can be pulled out into them', () => {
  for (const block of [numberBlock, fraction, text, yesNo]) {
    expect(block).toMatchObject({ plain: true });
    expect(Object.keys(block.slots ?? {})).toEqual(['value']);
  }
  expect(numberBlock.slots?.value.type).toBe('number');
  expect(fraction.slots?.value.type).toBe('fraction');
  expect(text.slots?.value.type).toBe('text');
});

test('each plain value block gives back its own value', () => {
  const world = makeFakeWorld();

  expect(runBlock(numberBlock, world, { value: 7 })).toBe(7);
  expect(runBlock(fraction, world, { value: makeFraction(1, 4) })).toEqual(makeFraction(1, 4));
  expect(runBlock(text, world, { value: 'hello' })).toBe('hello');
  expect(runBlock(yesNo, world, { value: true })).toBe(true);
});
