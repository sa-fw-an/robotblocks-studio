import { expect, test } from 'vitest';
import { readArg } from '../link-input';

test("a link's number is the whole number in the page's arg field, and none when it holds no number", () => {
  expect(readArg({ arg: 7 })).toBe(7);
  expect(readArg({ arg: '12' })).toBe(12);
  expect(readArg({ arg: 3.9 })).toBe(3);
  for (const answer of [{ arg: 'seven' }, { arg: null }, { other: 7 }, [7], null]) {
    expect(readArg(answer), JSON.stringify(answer)).toBeUndefined();
  }
});
