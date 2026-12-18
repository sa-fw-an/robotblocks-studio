import type { Page } from '@playwright/test';

/** Whether every plugin and words file the page loaded is in the service worker's caches, so it opens offline. */
export function isEveryLoadedFileKept(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const loaded = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter(
        (address) => address.includes('/assets/plugins/') || address.includes('/assets/text/'),
      );
    const kept = await Promise.all(
      loaded.map((address) => caches.match(address, { ignoreVary: true })),
    );
    return loaded.length > 0 && kept.every((response) => response !== undefined);
  });
}
