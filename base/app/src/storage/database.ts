/** The stores in the browser database (10 §7.1). `appState` keeps the last opened project; `fileHandles` each project's device file. */
export type StoreName =
  'projectList' | 'projects' | 'blobs' | 'settings' | 'viewState' | 'appState' | 'fileHandles';

export const STORE_NAMES: readonly StoreName[] = [
  'projectList',
  'projects',
  'blobs',
  'settings',
  'viewState',
  'appState',
  'fileHandles',
];

/** One write in a batch: put a value under a key, or take the key away. */
export type Write =
  | { store: StoreName; key: string; value: unknown }
  | { store: StoreName; key: string; remove: true };

/** The little the storage part needs from IndexedDB, so its rules can be tested without a browser. */
export type Database = {
  read(store: StoreName, key: string): Promise<unknown>;
  readAll(store: StoreName): Promise<[string, unknown][]>;
  // All writes in one transaction, so a crash leaves either the old copy or the new one, never half (10 §7.2).
  write(writes: readonly Write[]): Promise<void>;
};

/** The database and channel name for this app folder, so two copies on one site never share storage (10 §4). */
export function storageName(pageUrl: string): string {
  return `robotblocks:${new URL('./', pageUrl).pathname}`;
}
