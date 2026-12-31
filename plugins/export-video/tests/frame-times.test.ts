import { expect, test } from 'vitest';
import { frameTimes } from '../frame-times';

test('frames are 1/30 s apart from run time 0, up to the last that starts before the end', () => {
  expect(frameTimes(0.1)).toEqual([0, 1 / 30, 2 / 30]);
  expect(frameTimes(0.05)).toEqual([0, 1 / 30]);
});
