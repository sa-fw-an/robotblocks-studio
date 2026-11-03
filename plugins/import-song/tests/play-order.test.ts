import { expect, test } from 'vitest';
import { playOrder } from '../play-order';
import type { BarRepeat } from '../services';

function bar(more: Partial<BarRepeat> = {}): BarRepeat {
  return { startsRepeat: false, endsRepeat: 0, endings: [], ...more };
}

test('bars with no repeats play once, in order', () => {
  expect(playOrder([bar(), bar(), bar()])).toEqual([0, 1, 2]);
});

test('a repeat with no forward sign goes back to the first bar', () => {
  expect(playOrder([bar(), bar({ endsRepeat: 2 }), bar()])).toEqual([0, 1, 0, 1, 2]);
});

test('a repeat goes back to its forward sign', () => {
  const bars = [bar(), bar({ startsRepeat: true }), bar({ endsRepeat: 2 })];

  expect(playOrder(bars)).toEqual([0, 1, 2, 1, 2]);
});

test('a repeat marked to play three times plays three times', () => {
  expect(playOrder([bar({ endsRepeat: 3 })])).toEqual([0, 0, 0]);
});

test('the first ending plays the first time, the second ending the second time', () => {
  const bars = [
    bar({ startsRepeat: true }),
    bar({ endings: [1], endsRepeat: 2 }),
    bar({ endings: [2] }),
    bar(),
  ];

  expect(playOrder(bars)).toEqual([0, 1, 0, 2, 3]);
});

test('an ending of two passes plays on both, then the third ending', () => {
  const bars = [bar(), bar({ endings: [1, 2], endsRepeat: 2 }), bar({ endings: [3] })];

  expect(playOrder(bars)).toEqual([0, 1, 0, 1, 0, 2]);
});

test('a second repeat after an ending goes back only to the end of the first', () => {
  const bars = [
    bar({ endings: [1], endsRepeat: 2 }),
    bar({ endings: [2] }),
    bar(),
    bar({ endsRepeat: 2 }),
  ];

  expect(playOrder(bars)).toEqual([0, 1, 2, 3, 2, 3]);
});

test('a repeat played more than 16 times in a broken file plays 16 times', () => {
  expect(playOrder([bar({ endsRepeat: 1000 })])).toHaveLength(16);
});
