import type { Page } from '@playwright/test';

// What a user who has been here before has stored: the intro seen, and the Music preset chosen.
const RETURN_VISIT_SETTINGS = { 'app.introSeen': true, preset: 'music' };

/** Writes the settings into the app's own browser storage from a plain file of the site, before the app
 * first loads, so it opens as a later visit: at Home, with no intro and no picker. */
export async function storeReturnVisit(page: Page): Promise<void> {
  await page.goto('/favicon.svg');
  await page.evaluate(
    (settings) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onupgradeneeded = () => {
          opening.result.createObjectStore('settings');
        };
        opening.onerror = () => {
          reject(new Error('Browser storage could not be opened'));
        };
        opening.onsuccess = () => {
          const database = opening.result;
          const writing = database.transaction('settings', 'readwrite');
          for (const [name, value] of Object.entries(settings)) {
            writing.objectStore('settings').put(value, name);
          }
          writing.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    RETURN_VISIT_SETTINGS,
  );
}

/** Every value kept in one of the app's browser stores, like `projects`, as text. It waits for the app's own
 * writes to that store: writes to the same store finish in the order they began, so this one ends after the app's. */
export function readStore(page: Page, store: string): Promise<string> {
  return page.evaluate(
    (storeName) =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onerror = () => {
          reject(new Error('Browser storage could not be opened'));
        };
        opening.onsuccess = () => {
          const database = opening.result;
          const writing = database.transaction(storeName, 'readwrite');
          const reading = writing.objectStore(storeName).getAll();
          writing.oncomplete = () => {
            database.close();
            resolve(JSON.stringify(reading.result));
          };
        };
      }),
    store,
  );
}

/** Waits until every setting the app has started to store is in browser storage, so a reload or a new
 * address keeps it. The app writes a setting at once, but a page that goes away mid-write loses it. */
export async function waitForStoredSettings(page: Page): Promise<void> {
  await readStore(page, 'settings');
}
