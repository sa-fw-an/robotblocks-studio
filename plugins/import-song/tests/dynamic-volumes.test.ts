import { expect, test } from 'vitest';
import { volumeOf } from '../dynamic-volumes';

test('each dynamics mark plays louder than the one before, and mf at the starting volume 50', () => {
  const volumes = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'].map(volumeOf);

  expect(volumes).toEqual([10, 20, 30, 40, 50, 65, 80, 95]);
});

test('a word that is no dynamics mark gives no volume', () => {
  expect(volumeOf('trill')).toBeUndefined();
  expect(volumeOf('constructor')).toBeUndefined();
});
