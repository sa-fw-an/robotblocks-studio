import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { catalog } from '../src/catalog';

const APP = 'https://app.example/studio/';
// A path in a value, since the worker's types are a browser worker's, not a page's.
const WORKER_FILE = '../sw/sw.ts';

// What a browser hands the worker for each request.
class FetchEvent {
  answer: Promise<Response> | undefined;
  constructor(readonly request: Request) {}
  respondWith(answer: Promise<Response>): void {
    this.answer = answer;
  }
  waitUntil(): void {}
}

let answerTo: (address: string) => Promise<string | undefined>;

// Starts the real service worker with a one-page build already kept, and gives back how it answers an
// address: with the kept page's words, or undefined when it leaves the request to the network.
async function startWorker(): Promise<typeof answerTo> {
  const listeners: ((event: FetchEvent) => void)[] = [];
  const kept = () => Promise.resolve(new Response('kept page'));
  vi.stubGlobal('location', new URL('sw.js', APP));
  vi.stubGlobal('registration', { scope: APP });
  vi.stubGlobal('caches', { open: () => Promise.resolve({ match: kept }), match: kept });
  vi.stubGlobal('FetchEvent', FetchEvent);
  vi.stubGlobal('ExtendableEvent', FetchEvent);
  vi.stubGlobal('self', {
    location,
    __WB_DISABLE_DEV_LOGS: true,
    __WB_MANIFEST: [{ url: 'index.html', revision: '1' }],
    addEventListener: (type: string, listener: (event: FetchEvent) => void) => {
      if (type === 'fetch') listeners.push(listener);
    },
  });
  await import(WORKER_FILE);
  return async (address) => {
    const event = new FetchEvent(new Request(new URL(address, APP)));
    for (const listener of listeners) listener(event);
    return (await event.answer)?.text();
  };
}

beforeAll(async () => {
  answerTo = await startWorker();
});
afterAll(() => {
  vi.unstubAllGlobals();
});

test('a page opened by one of our links comes from the kept files, in any case the app reads', async () => {
  const pluginLinks = catalog.flatMap(({ info }) => info.linkNames ?? []);
  const links = [
    ...pluginLinks.map((name) => `?${name}=abc`),
    '?playlist=abc#planet',
    '?ID=rain-song&Run=True',
    '?inurl=numbers.json&OutURL=results&utm_source=mail',
    '?pseudo-languages',
  ];

  for (const link of links) expect(await answerTo(link), link).toBe('kept page');
});

test('an address that is not one of our links still goes to the network', async () => {
  for (const address of ['?idea=1', '?page=2&id=abc', 'planet/projects?id=abc', 'data.json']) {
    expect(await answerTo(address), address).toBeUndefined();
  }
});
