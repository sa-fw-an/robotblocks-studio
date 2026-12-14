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

test("a codec rule quoted in the video library's error messages is allowed", () => {
  const message = 'adhere to https://www.w3.org/TR/webcodecs-aac-codec-registration/.';

  expect(findOutsideLinks(message)).toEqual([]);
});

test('the server address the app is built with is allowed', () => {
  const built = 'fetch("http://localhost:8787/health")';

  expect(findOutsideLinks(built, 'http://localhost:8787')).toEqual([]);
  expect(findOutsideLinks(built)).toEqual(['http://localhost:8787/health']);
});

test("the page policy's rule for a server on this computer is allowed, but not a real local address", () => {
  const policy = 'connect-src https: http://localhost:* http://127.0.0.1:*';

  expect(findOutsideLinks(policy)).toEqual([]);
  expect(findOutsideLinks('fetch("http://localhost:8787")')).toEqual(['http://localhost:8787']);
});

test('an empty server address allows nothing more', () => {
  expect(findOutsideLinks('<a href="https://other.test/">', '')).toEqual(['https://other.test/']);
});
