import { expect, test } from 'vitest';
import { readWork, withWork } from '../src/tools/tool-work';

const PLACE = { project: 'p1', from: 'b1' };

test('kept work reads back only for its own tool block and project', () => {
  const stored = withWork(undefined, PLACE, 'grid');

  expect(readWork(stored, PLACE)).toBe('grid');
  expect(readWork(stored, { project: 'p1', from: 'b2' })).toBeUndefined();
  expect(readWork(stored, { project: 'p2', from: 'b1' })).toBeUndefined();
});

test('only the newest 20 works are kept, and keeping one again moves it first', () => {
  let stored = withWork(undefined, PLACE, 'first');
  for (let block = 2; block <= 21; block++) {
    stored = withWork(stored, { project: 'p1', from: `b${String(block)}` }, block);
  }

  expect(readWork(stored, PLACE)).toBeUndefined();
  expect(readWork(stored, { project: 'p1', from: 'b2' })).toBe(2);
});
