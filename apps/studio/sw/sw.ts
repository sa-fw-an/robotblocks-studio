import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { setCacheNameDetails } from 'workbox-core';
import { precacheAndRoute } from 'workbox-precaching';
import type { PrecacheEntry } from 'workbox-precaching';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | PrecacheEntry)[] };

// Cache names carry the app's folder, so two copies on one site never share caches (10 §4).
const CACHE_PREFIX = `robotblocks:${new URL('./', self.location.href).pathname}`;
const PLUGINS_CACHE = `${CACHE_PREFIX}-plugins`;
const MEDIA_CACHE = `${CACHE_PREFIX}-media`;
const EXAMPLES_CACHE = `${CACHE_PREFIX}-examples`;
const PLUGINS_FOLDER = new URL('./assets/plugins/', self.location.href).href;
const MEDIA_FOLDER = new URL('./assets/media/', self.location.href).href;
const EXAMPLES_FOLDER = new URL('./assets/examples/', self.location.href).href;

// The list holds every built file. Plugin code, media and examples are left out of the shell (10 §5.1).
const BUILD_FILES = self.__WB_MANIFEST.map((entry) =>
  typeof entry === 'string' ? { url: entry } : entry,
);
const BUILD_ADDRESSES = new Set(
  BUILD_FILES.map((entry) => new URL(entry.url, self.location.href).href),
);

function isExtra(address: string): boolean {
  return [PLUGINS_FOLDER, MEDIA_FOLDER, EXAMPLES_FOLDER].some((folder) =>
    address.startsWith(folder),
  );
}

function cacheFor(address: string): string {
  if (address.startsWith(MEDIA_FOLDER)) return MEDIA_CACHE;
  if (address.startsWith(EXAMPLES_FOLDER)) return EXAMPLES_CACHE;
  return PLUGINS_CACHE;
}

setCacheNameDetails({ prefix: CACHE_PREFIX, precache: 'shell' });
precacheAndRoute(
  BUILD_FILES.filter((entry) => !isExtra(new URL(entry.url, self.location.href).href)),
);

// A module import asks with an Origin header and the server answers `Vary: Origin`; a hashed file is the same for every asker.
const MATCH_ANY_ASKER = { ignoreVary: true };

// Hashed names never change, so a cached copy is always right. Errors and partial answers are never kept.
registerRoute(
  ({ url }) => url.href.startsWith(PLUGINS_FOLDER),
  new CacheFirst({
    cacheName: PLUGINS_CACHE,
    matchOptions: MATCH_ANY_ASKER,
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  }),
);
// An example is kept once it has been opened, like plugin code (10 §5.1).
registerRoute(
  ({ url }) => url.href.startsWith(EXAMPLES_FOLDER),
  new CacheFirst({
    cacheName: EXAMPLES_CACHE,
    matchOptions: MATCH_ANY_ASKER,
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  }),
);
// Safari asks for byte ranges when it plays media; they are cut from the whole cached file (10 §5.1).
registerRoute(
  ({ url }) => url.href.startsWith(MEDIA_FOLDER),
  new CacheFirst({
    cacheName: MEDIA_CACHE,
    matchOptions: MATCH_ANY_ASKER,
    plugins: [new CacheableResponsePlugin({ statuses: [200] }), new RangeRequestsPlugin()],
  }),
);

async function cacheFiles(addresses: readonly string[]): Promise<void> {
  for (const address of addresses.filter(isExtra)) {
    const cache = await caches.open(cacheFor(address));
    if ((await cache.match(address)) === undefined) await cache.add(address);
  }
}

// Old plugin, media and example files are dropped once this version starts: only this build's files stay (10 §6.3).
async function dropOldFiles(): Promise<void> {
  for (const cacheName of [PLUGINS_CACHE, MEDIA_CACHE, EXAMPLES_CACHE]) {
    const cache = await caches.open(cacheName);
    const requests = await cache.keys();
    const old = requests.filter((request) => !BUILD_ADDRESSES.has(request.url));
    await Promise.all(old.map((request) => cache.delete(request)));
  }
}

function readAddresses(data: unknown): string[] {
  if (typeof data !== 'object' || data === null || !('addresses' in data)) return [];
  return Array.isArray(data.addresses)
    ? data.addresses.filter((item) => typeof item === 'string')
    : [];
}

// The new version waits until the user says Reload: it never swaps in the middle of work (10 §6.1).
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  const data: unknown = event.data;
  if (typeof data !== 'object' || data === null || !('type' in data)) return;
  if (data.type === 'SKIP_WAITING') void self.skipWaiting();
  if (data.type === 'CACHE_FILES') event.waitUntil(cacheFiles(readAddresses(data)));
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(dropOldFiles());
});
