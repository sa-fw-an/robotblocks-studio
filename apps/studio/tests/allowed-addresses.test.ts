import { afterEach, expect, test, vi } from 'vitest';
import type { DataService } from '../../../plugins/data/services';
import type { WebLinksService } from '../../../plugins/web-links/services';
import { startTestBase } from './test-base';

const PAGE = 'https://rbs.example/app/';
const SERVER = 'https://server.example/rbs';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// Whether the data plugin reads a page at this address, and whether web-links sends a result there.
async function callsAllowed(address: string) {
  vi.stubGlobal('location', new URL(`?outurl=${encodeURIComponent(address)}`, PAGE));
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('1')));
  vi.stubEnv('VITE_RBS_SERVER', SERVER);
  const { kernel } = await startTestBase(['data', 'web-links']);
  const data = kernel.apiFor('data').services.get<DataService>('data');
  const webLinks = kernel.apiFor('web-links').services.get<WebLinksService>('web-links');
  return {
    data: data.readWebPage(address).failCode !== 'otherSite',
    webLinks: webLinks.returnValue(1),
  };
}

test.each([
  ['/lesson.json', true],
  ['https://rbs.example/lesson.json', true],
  ['https://server.example/lesson.json', true],
  ['http://rbs.example/lesson.json', false],
  ['https://rbs.example:8443/lesson.json', false],
  ['https://sub.rbs.example/lesson.json', false],
  ['https://rbs.example@elsewhere.example/lesson.json', false],
  ['//elsewhere.example/lesson.json', false],
  ['data:text/plain,1', false],
  ['javascript:alert(1)', false],
  ['http://[bad', false],
])('data and web-links agree on whether a program may call %s', async (address, isAllowed) => {
  expect(await callsAllowed(address)).toEqual({ data: isAllowed, webLinks: isAllowed });
});
