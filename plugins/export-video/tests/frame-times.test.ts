import { expect, test } from 'vitest';
import { frameTimes } from '../frame-times';

test('a tenth of a second has three frames, 1/30 s apart from run time 0', () => {
  expect(frameTimes(0.1)).toEqual([0, 1 / 30, 2 / 30]);
});

test('a video that ends between two frames keeps the frame that starts before its end', () => {
  expect(frameTimes(0.05)).toEqual([0, 1 / 30]);
});
