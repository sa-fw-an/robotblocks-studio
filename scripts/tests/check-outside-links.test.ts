import { expect, test } from 'vitest';
import { findOutsideLinks } from '../check-outside-links.ts';

test('a built file with only relative addresses is fine', () => {
  expect(findOutsideLinks('<script src="./assets/index-1a2b.js"></script>')).toEqual([]);
});

test('a link to another site is caught', () => {
  expect(findOutsideLinks('<link href="https://fonts.example.com/a.css">')).toEqual([
    'https://fonts.example.com/a.css',
  ]);
});

test('an SVG namespace name is allowed', () => {
  expect(findOutsideLinks('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).toEqual([]);
});
