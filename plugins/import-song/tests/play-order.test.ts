import { expect, test } from 'vitest';
import { playOrder } from '../play-order';
import type { BarRepeat } from '../services';

function bar(more: Partial<BarRepeat> = {}): BarRepeat {
  return {
    startsRepeat: false,
    endsRepeat: 0,
    endings: [],
    isRepeatedAfterJump: false,
    jumps: [],
    ...more,
  };
}

test('a repeat goes back to its forward sign, or to the first bar, as many times as it is marked', () => {
  const fromSign = [bar(), bar({ startsRepeat: true }), bar({ endsRepeat: 2 })];

  expect(playOrder([bar(), bar(), bar()])).toEqual([0, 1, 2]);
  expect(playOrder([bar(), bar({ endsRepeat: 2 }), bar()])).toEqual([0, 1, 0, 1, 2]);
  expect(playOrder(fromSign)).toEqual([0, 1, 2, 1, 2]);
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

test('a repeat that starts in the second ending plays that ending every time', () => {
  const first = [bar(), bar({ endings: [1], endsRepeat: 2 })];

  // `|1 :|2 |: | :|`, with the second ending one bar long, then two.
  for (const endings of [[], [2]]) {
    const second = [bar({ endings: [2], startsRepeat: true }), bar({ endings, endsRepeat: 2 })];
    expect(playOrder([...first, ...second, bar()])).toEqual([0, 1, 0, 2, 3, 2, 3, 4]);
  }
});

test('a first ending alone plays once, and the repeat goes on without it', () => {
  expect(playOrder([bar(), bar({ endings: [1], endsRepeat: 2 }), bar()])).toEqual([0, 1, 0, 2]);
});

const START = bar({ startsRepeat: true });
const END = bar({ endsRepeat: 2 });
const ONE_BAR_REPEAT = bar({ startsRepeat: true, endsRepeat: 2 });

test('a repeat inside another plays in full each time the outer one comes round', () => {
  expect(playOrder([START, ONE_BAR_REPEAT, END, bar()])).toEqual([0, 1, 1, 2, 0, 1, 1, 2, 3]);
  expect(playOrder([START, START, ONE_BAR_REPEAT, END, END])).toEqual([
    0, 1, 2, 2, 3, 1, 2, 2, 3, 4, 0, 1, 2, 2, 3, 1, 2, 2, 3, 4,
  ]);
});

test('the inner repeat and the outer one each keep their own endings', () => {
  const first = bar({ endings: [1], endsRepeat: 2 });
  const second = bar({ endings: [2] });

  expect(playOrder([START, START, first, second, END])).toEqual([
    0, 1, 2, 1, 3, 4, 0, 1, 2, 1, 3, 4,
  ]);
  expect(playOrder([START, ONE_BAR_REPEAT, first, second])).toEqual([0, 1, 1, 2, 0, 1, 1, 3]);
});

test('a repeat inside a first ending plays only on the first pass', () => {
  const inner = bar({ startsRepeat: true, endsRepeat: 2, endings: [1] });
  const first = bar({ endings: [1], endsRepeat: 2 });

  expect(playOrder([START, inner, first, bar({ endings: [2] })])).toEqual([0, 1, 1, 2, 0, 3]);
});

test('a repeat sign that nothing ends holds no repeat', () => {
  expect(playOrder([START, ONE_BAR_REPEAT, bar()])).toEqual([0, 1, 1, 2]);
});

test('after a jump back, a repeat inside another plays once too', () => {
  const bars = [START, ONE_BAR_REPEAT, END, bar({ jumps: ['daCapo'] })];

  expect(playOrder(bars)).toEqual([0, 1, 1, 2, 0, 1, 1, 2, 3, 0, 1, 2, 3]);
});

test('a first ending right after a second one belongs to the repeat that starts there', () => {
  const first = bar({ endings: [1], endsRepeat: 2 });
  const second = bar({ endings: [2] });

  expect(playOrder([bar(), first, second, { ...first, startsRepeat: true }, second])).toEqual([
    0, 1, 0, 2, 3, 4,
  ]);
});

test('a repeat played more than 16 times in a broken file plays 16 times', () => {
  expect(playOrder([bar({ endsRepeat: 1000 })])).toHaveLength(16);
});

test('D.C. goes back to the start and D.S. to the segno, and Fine stops only after the jump', () => {
  const toSegno = [bar(), bar({ jumps: ['segno'] }), bar({ jumps: ['dalSegno'] }), bar()];
  const alFine = [bar(), bar({ jumps: ['fine'] }), bar({ jumps: ['daCapo'] })];

  expect(playOrder([bar(), bar({ jumps: ['daCapo'] })])).toEqual([0, 1, 0, 1]);
  expect(playOrder(toSegno)).toEqual([0, 1, 2, 1, 2, 3]);
  expect(playOrder(alFine)).toEqual([0, 1, 2, 0, 1]);
});

test('D.S. al Coda goes from To Coda to the coda after the jump', () => {
  const bars = [
    bar({ jumps: ['segno'] }),
    bar({ jumps: ['toCoda'] }),
    bar({ jumps: ['dalSegno'] }),
    bar({ jumps: ['coda'] }),
  ];

  expect(playOrder(bars)).toEqual([0, 1, 2, 0, 1, 3]);
});

test('with no To Coda, the first of two coda signs is where play goes to the coda', () => {
  const bars = [
    bar({ jumps: ['coda'] }),
    bar(),
    bar({ jumps: ['daCapo'] }),
    bar({ jumps: ['coda'] }),
  ];

  expect(playOrder(bars)).toEqual([0, 1, 2, 0, 3]);
});

test('after a jump back a repeat plays once, with its last ending', () => {
  const bars = [
    bar({ startsRepeat: true }),
    bar({ endings: [1], endsRepeat: 2 }),
    bar({ endings: [2], jumps: ['daCapo'] }),
  ];

  expect(playOrder(bars)).toEqual([0, 1, 0, 2, 0, 2]);
});

test('a repeat the file plays after the jump too is played again', () => {
  const bars = [bar({ endsRepeat: 2, isRepeatedAfterJump: true }), bar({ jumps: ['daCapo'] })];

  expect(playOrder(bars)).toEqual([0, 0, 1, 0, 0, 1]);
});

test('a coda that the file repeats after the jump goes back to the coda sign, not before it', () => {
  const coda = bar({ jumps: ['coda'], endsRepeat: 2, isRepeatedAfterJump: true });

  expect(playOrder([bar(), bar({ jumps: ['toCoda'] }), bar({ jumps: ['daCapo'] }), coda])).toEqual([
    0, 1, 2, 0, 1, 3, 3,
  ]);
});

test('jumps that would play more than 20000 bars give no order', () => {
  const bars = Array.from({ length: 300 }, () => bar({ jumps: ['daCapo'] }));

  expect(playOrder(bars)).toBeUndefined();
});

test('a song of 60,000 bars is told apart as broken at once, whatever its endings', () => {
  const bars = Array.from({ length: 60_000 }, () => bar({ endings: [16] }));

  expect(playOrder(bars)).toBeUndefined();
});
