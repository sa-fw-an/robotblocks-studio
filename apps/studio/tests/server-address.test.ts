import { expect, test } from 'vitest';
import { chooseServerAddress } from '../src/server-address';
import { makeTestPlugin, startTestBase } from './test-base';

test('the address typed in Settings wins over the one the app was built with', () => {
  expect(chooseServerAddress('http://typed.test', 'http://built.test')).toBe('http://typed.test');
});

test('with nothing typed, the address the app was built with is used', () => {
  expect(chooseServerAddress('', 'http://built.test')).toBe('http://built.test');
  expect(chooseServerAddress(undefined, 'http://built.test')).toBe('http://built.test');
});

test('with no address anywhere there is no server', () => {
  expect(chooseServerAddress(undefined, undefined)).toBeNull();
});

test('an address loses its last slashes and spaces, so a plugin can add a path', () => {
  expect(chooseServerAddress(' http://localhost:8787// ', undefined)).toBe('http://localhost:8787');
});

test('typed words that are not a web address are skipped', () => {
  expect(chooseServerAddress('my server', 'http://built.test')).toBe('http://built.test');
  expect(chooseServerAddress('ftp://files.test', undefined)).toBeNull();
});

test('an address keeps its path, so a server can live in a folder', () => {
  expect(chooseServerAddress('https://example.test/rbs/', undefined)).toBe(
    'https://example.test/rbs',
  );
});

test('an address with a query or a hash is skipped', () => {
  expect(chooseServerAddress('http://localhost:8787/?key=1', undefined)).toBeNull();
  expect(chooseServerAddress('http://localhost:8787/#top', undefined)).toBeNull();
});

test('a name and password in the address are left out', () => {
  expect(chooseServerAddress('http://me:secret@localhost:8787', undefined)).toBe(
    'http://localhost:8787',
  );
});

test('a plugin reads the address the person typed in Settings through api.server', async () => {
  let address: string | null = null;
  const reader = makeTestPlugin('reader', [], {
    start(api) {
      address = api.server.address();
    },
  });

  await startTestBase(['reader'], [reader], {
    userValues: { 'app.serverAddress': 'http://localhost:8787/' },
  });

  expect(address).toBe('http://localhost:8787');
});
