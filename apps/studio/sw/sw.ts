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

// Plugin code, media, examples, words and the play-only page are kept the first time they are used, each in its own cache (10 §5.1).
const KEPT_ON_FIRST_USE = ['plugins', 'media', 'examples', 'text', 'player'].map((kind) => ({
  folder: new URL(`./assets/${kind}/`, self.location.href).href,
  cacheName: `${CACHE_PREFIX}-${kind}`,
}));

// The list holds every built file. The files kept on first use are left out of the shell (10 §5.1).
const BUILD_FILES = self.__WB_MANIFEST.map((entry) =>
  typeof entry === 'string' ? { url: entry } : entry,
);
const BUILD_ADDRESSES = new Set(
  BUILD_FILES.map((entry) => new URL(entry.url, self.location.href).href),
);

function cacheFor(address: string): string | undefined {
  return KEPT_ON_FIRST_USE.find(({ folder }) => address.startsWith(folder))?.cacheName;
}

setCacheNameDetails({ prefix: CACHE_PREFIX, precache: 'shell' });
precacheAndRoute(
  BUILD_FILES.filter(
    (entry) => cacheFor(new URL(entry.url, self.location.href).href) === undefined,
  ),
);

// A module import asks with an Origin header and the server answers `Vary: Origin`; a hashed file is the same for every asker.
const MATCH_ANY_ASKER = { ignoreVary: true };

// Hashed names never change, so a cached copy is always right. Errors and partial answers are never kept.
for (const { folder, cacheName } of KEPT_ON_FIRST_USE) {
  registerRoute(
    ({ url }) => url.href.startsWith(folder),
    new CacheFirst({
      cacheName,
      matchOptions: MATCH_ANY_ASKER,
      // Safari asks for byte ranges when it plays media; they are cut from the whole cached file (10 §5.1).
      plugins: [new CacheableResponsePlugin({ statuses: [200] }), new RangeRequestsPlugin()],
    }),
  );
}

async function cacheFiles(addresses: readonly string[]): Promise<void> {
  for (const address of addresses) {
    const cacheName = cacheFor(address);
    if (cacheName === undefined) continue;
    const cache = await caches.open(cacheName);
    if ((await cache.match(address)) === undefined) await cache.add(address);
  }
}

// Old files are dropped once this version starts: only this build's files stay (10 §6.3).
async function dropOldFiles(): Promise<void> {
  for (const { cacheName } of KEPT_ON_FIRST_USE) {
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
