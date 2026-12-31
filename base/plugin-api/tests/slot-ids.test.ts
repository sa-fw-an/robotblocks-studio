import { expect, test } from 'vitest';
import { assetIdOf, pluggedBlockId } from '../src/index';
import type { ProjectSlotValue } from '../src/index';

test('pluggedBlockId finds the id of a plugged block, and nothing in any other value', () => {
  const values: ProjectSlotValue[] = [{ block: 'b1' }, 4, null, { asset: 'a1' }, [{ block: 'b1' }]];
  expect(values.map(pluggedBlockId)).toEqual(['b1', undefined, undefined, undefined, undefined]);
});

test('assetIdOf finds the id of an asset, and nothing in any other value', () => {
  const values: ProjectSlotValue[] = [{ asset: 'a1' }, 'a1', { block: 'b1' }, { asset: 5 }];
  expect(values.map(assetIdOf)).toEqual(['a1', undefined, undefined, undefined]);
});
