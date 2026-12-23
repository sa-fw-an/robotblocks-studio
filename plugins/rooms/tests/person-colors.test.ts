import { expect, test } from 'vitest';
import { giveColors } from '../person-colors';

function person(member: string) {
  return { member, name: member };
}

test('people get colours in the order they came, and keep them when someone leaves', () => {
  const three = giveColors([], [person('a'), person('b'), person('c')]);
  expect(three.map(({ color }) => color)).toEqual([0, 1, 2]);

  const after = giveColors(three, [person('b'), person('c'), person('d')]);

  expect(after.map(({ color }) => color)).toEqual([1, 2, 0]);
});

test('a ninth person shares a colour', () => {
  const nine = giveColors([], ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map(person));

  expect(nine.at(-1)?.color).toBe(0);
});
