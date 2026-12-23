import { afterEach, expect, test, vi } from 'vitest';
import { chooseServerAddress } from '../src/server-address';
import { makeTestPlugin, startTestBase } from './test-base';

afterEach(() => {
  vi.unstubAllEnvs();
});

// The address the app would use if it were built with this one.
function addressBuiltWith(built: string | undefined): string | null {
  vi.stubEnv('VITE_RBS_SERVER', built);
  return chooseServerAddress();
}

test('the server address is the one the app was built with', () => {
  expect(addressBuiltWith('https://built.test')).toBe('https://built.test');
});

test('an app built with no address has no server', () => {
  expect(addressBuiltWith(undefined)).toBeNull();
  expect(addressBuiltWith('')).toBeNull();
});

test('an address loses its last slashes and spaces, so a plugin can add a path', () => {
  expect(addressBuiltWith(' http://localhost:8787// ')).toBe('http://localhost:8787');
});

test('words that are not a web address are skipped', () => {
  expect(addressBuiltWith('my server')).toBeNull();
  expect(addressBuiltWith('ftp://files.test')).toBeNull();
});

test('an address keeps its path, so a server can live in a folder', () => {
  expect(addressBuiltWith('https://example.test/rbs/')).toBe('https://example.test/rbs');
});

test('an address with a query or a hash is skipped', () => {
  expect(addressBuiltWith('http://localhost:8787/?key=1')).toBeNull();
  expect(addressBuiltWith('http://localhost:8787/#top')).toBeNull();
});

test('a name and password in the address are left out', () => {
  expect(addressBuiltWith('http://me:secret@localhost:8787')).toBe('http://localhost:8787');
});

// Starts a plugin that reads api.server.address(), for a person whose stored settings hold an address.
async function addressPluginReads(): Promise<string | null> {
  let address: string | null = null;
  const reader = makeTestPlugin('reader', [], {
    start(api) {
      address = api.server.address();
    },
  });
  const userValues = { 'app.serverAddress': 'http://stored.test' };
  await startTestBase(['reader'], [reader], { userValues });
  return address;
}

test('an address an older version stored in Settings is ignored', async () => {
  vi.stubEnv('VITE_RBS_SERVER', '');
  expect(await addressPluginReads()).toBeNull();

  vi.stubEnv('VITE_RBS_SERVER', 'http://built.test');
  expect(await addressPluginReads()).toBe('http://built.test');
});
