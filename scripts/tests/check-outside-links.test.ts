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

test("the licence words inside the intro's title font are allowed", () => {
  const font =
    '"vendor_url":"http://www.magenta.gr","license_url":"http://www.ellak.gr/fonts/MgOpen/license.html"';

  expect(findOutsideLinks(font)).toEqual([]);
});

test('the server address the app is built with is allowed', () => {
  const built = 'fetch("https://server.example.org/health")';

  expect(findOutsideLinks(built, ['https://server.example.org'])).toEqual([]);
  expect(findOutsideLinks(built)).toEqual(['https://server.example.org/health']);
});

test("the server's address may end with a slash or a folder: the page policy names it without", () => {
  const policy = 'connect-src https://server.example.org;';

  expect(findOutsideLinks(policy, ['https://server.example.org/'])).toEqual([]);
  expect(findOutsideLinks(policy, ['https://server.example.org/rbs'])).toEqual([]);
});

test("the app's own address, which a shared link's picture needs, is allowed", () => {
  const tag = '<meta property="og:image" content="https://app.example.org/art/link-preview.png" />';

  expect(findOutsideLinks(tag, ['', 'https://app.example.org/art'])).toEqual([]);
});

test('a server on this computer is allowed at any port, as the page policy allows', () => {
  const policy = 'connect-src https: http://localhost:* http://127.0.0.1:*; img-src';
  const help =
    'Like http://localhost:8787. Or http://localhost:8787। Or http://127.0.0.1:8787/health';

  expect(findOutsideLinks(policy)).toEqual([]);
  expect(findOutsideLinks(help)).toEqual([]);
});

test('a link that only starts like a server on this computer is caught', () => {
  expect(findOutsideLinks('http://localhost.other.test/ http://localhost:1@other.test/')).toEqual([
    'http://localhost.other.test/',
    'http://localhost:1@other.test/',
  ]);
});

test('the words "it starts with https://" name no link, in any language', () => {
  const words = 'It starts with http:// or https://. 웹 주소는 https://로 시작해요. http://\u200e';

  expect(findOutsideLinks(words)).toEqual([]);
});

test('an empty address allows nothing more', () => {
  expect(findOutsideLinks('<a href="https://other.test/">', [''])).toEqual(['https://other.test/']);
});
