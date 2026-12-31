import { afterEach, expect, test, vi } from 'vitest';
import { chooseServerAddress } from '../src/server-address';
import { makeTestPlugin, startTestBase } from './test-base';

afterEach(() => {
  vi.unstubAllEnvs();
});

// What the app is built with, and the address it uses: a plugin can add a path to it.
const BUILT_WITH = new Map([
  ['https://built.test', 'https://built.test'],
  [' http://localhost:8787// ', 'http://localhost:8787'],
  ['https://example.test/rbs/', 'https://example.test/rbs'],
  ['http://me:secret@localhost:8787', 'http://localhost:8787'],
  ['', null],
  ['my server', null],
  ['ftp://files.test', null],
  ['http://localhost:8787/?key=1', null],
  ['http://localhost:8787/#top', null],
]);

test('the server address is the one the app was built with, tidied, or none if it is no plain web address', () => {
  const used = [...BUILT_WITH.keys()].map((built) => {
    vi.stubEnv('VITE_RBS_SERVER', built);
    return [built, chooseServerAddress()];
  });

  expect(used).toEqual([...BUILT_WITH]);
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
