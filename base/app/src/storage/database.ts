/** The stores in the browser database (10 §7.1). `appState` holds what the app keeps for itself, like the last opened project. `backups` holds each project's stored text from before its last upgrade (05 §8.1). `fileHandles` holds each project's device file, for Save (10 §8). */
export type StoreName =
  | 'projectList'
  | 'projects'
  | 'blobs'
  | 'settings'
  | 'viewState'
  | 'appState'
  | 'backups'
  | 'fileHandles';

export const STORE_NAMES: readonly StoreName[] = [
  'projectList',
  'projects',
  'blobs',
  'settings',
  'viewState',
  'appState',
  'backups',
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
  // Just the keys, so listing the stored files doesn't read every file's bytes.
  readKeys(store: StoreName): Promise<string[]>;
  // All writes in one transaction, so a crash leaves either the old copy or the new one, never half (10 §7.2).
  write(writes: readonly Write[]): Promise<void>;
};

/** The database and channel name for this app folder, so two copies on one site never share storage (10 §4). */
export function storageName(pageUrl: string): string {
  return `robotblocks:${new URL('./', pageUrl).pathname}`;
}
