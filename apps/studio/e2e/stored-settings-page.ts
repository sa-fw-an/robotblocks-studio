import type { Page } from '@playwright/test';

// What a user who has been here before has stored: the intro seen, and the Music preset chosen.
const RETURN_VISIT_SETTINGS = { 'app.introSeen': true, preset: 'music' };

// A project whose blocks were all deleted, so a test starts from an empty workspace, not a new project's first blocks.
const EMPTY_PROJECT = {
  format: 1,
  id: 'p_empty',
  title: '',
  created: '2026-12-01T10:00:00.000Z',
  modified: '2026-12-01T10:05:00.000Z',
  app: '0.10.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};
const { id, title, modified } = EMPTY_PROJECT;

// What goes into each of the app's stores, by key.
const RETURN_VISIT_STORES = {
  settings: RETURN_VISIT_SETTINGS,
  projects: { [id]: JSON.stringify(EMPTY_PROJECT) },
  projectList: { [id]: { id, title, modified, size: 0, plugins: [] } },
  appState: { lastProject: id },
};

/** Writes the settings and an empty project into the app's own browser storage from a plain file of the site,
 * before the app first loads, so it opens as a later visit: at Home, with no intro and no picker. */
export async function storeReturnVisit(page: Page): Promise<void> {
  await page.goto('/favicon.svg');
  await page.evaluate(
    (stores) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onupgradeneeded = () => {
          for (const store of Object.keys(stores)) opening.result.createObjectStore(store);
        };
        opening.onerror = () => {
          reject(new Error('Browser storage could not be opened'));
        };
        opening.onsuccess = () => {
          const database = opening.result;
          const writing = database.transaction(Object.keys(stores), 'readwrite');
          for (const [store, entries] of Object.entries(stores)) {
            for (const [key, value] of Object.entries(entries)) {
              writing.objectStore(store).put(value, key);
            }
          }
          writing.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    RETURN_VISIT_STORES,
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
