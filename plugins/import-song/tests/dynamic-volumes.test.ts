import { expect, test } from 'vitest';
import { volumeOf } from '../dynamic-volumes';

test('each dynamics mark plays louder than the one before, and other words give no volume', () => {
  const volumes = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'].map(volumeOf);

  expect(volumes).toEqual([10, 20, 30, 40, 50, 65, 80, 95]);
  expect(['trill', 'constructor'].map(volumeOf)).toEqual([undefined, undefined]);
});
