import { expect, test } from 'vitest';
import { assetIdOf, pluggedBlockId } from '../src/index';
import type { ProjectSlotValue } from '../src/index';

test('pluggedBlockId finds the id of a plugged block', () => {
  expect(pluggedBlockId({ block: 'b1' })).toBe('b1');
});

test('pluggedBlockId finds nothing in a typed value, a file or a list', () => {
  const values: ProjectSlotValue[] = [4, null, { asset: 'a1' }, [{ block: 'b1' }]];
  expect(values.map(pluggedBlockId)).toEqual([undefined, undefined, undefined, undefined]);
});

test('assetIdOf finds the id of an asset', () => {
  expect(assetIdOf({ asset: 'a1' })).toBe('a1');
});

test('assetIdOf finds nothing in a typed value or a plugged block', () => {
  const values: ProjectSlotValue[] = ['a1', { block: 'b1' }, { asset: 5 }];
  expect(values.map(assetIdOf)).toEqual([undefined, undefined, undefined]);
});
