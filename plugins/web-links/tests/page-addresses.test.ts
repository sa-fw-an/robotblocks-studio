import { expect, test } from 'vitest';
import { allowedAddress, readPageAddresses } from '../page-addresses';

const PAGE = 'https://rbs.example/app/?id=rain';
const ORIGINS = ['https://rbs.example', 'http://localhost:8787'];

test('an address on this site, written in full or from this page, is allowed', () => {
  expect(allowedAddress('/?id=rain-song', PAGE, ORIGINS)).toBe('https://rbs.example/?id=rain-song');
  expect(allowedAddress('https://rbs.example/x', PAGE, ORIGINS)).toBe('https://rbs.example/x');
});

test('an address on another site, or one that is not a web page, is not', () => {
  expect(allowedAddress('https://elsewhere.example/', PAGE, ORIGINS)).toBeUndefined();
  expect(allowedAddress('javascript:alert(1)', PAGE, ORIGINS)).toBeUndefined();
  expect(allowedAddress('http://[bad', PAGE, ORIGINS)).toBeUndefined();
});

test('a link gives where to read its number and where to send a result, in any case', () => {
  const page = 'https://rbs.example/?InURL=/lesson/7.json&outurl=http://localhost:8787/back';

  expect(readPageAddresses(page, ORIGINS)).toEqual({
    inputAddress: 'https://rbs.example/lesson/7.json',
    returnAddress: 'http://localhost:8787/back',
  });
});

test('a link to an address on another site is left out', () => {
  const page = 'https://rbs.example/?outurl=https://elsewhere.example/steal';

  expect(readPageAddresses(page, ORIGINS).returnAddress).toBeUndefined();
});
