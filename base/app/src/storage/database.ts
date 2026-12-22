/** The stores in the browser database. `appState` holds what the app keeps for itself, like the last opened project. `backups` holds each project's stored text from before its last upgrade. `fileHandles` holds each project's device file, for Save. `deletedProjects` holds the rows of deleted projects that can still be restored. */
export type StoreName =
  | 'projectList'
  | 'projects'
  | 'blobs'
  | 'settings'
  | 'viewState'
  | 'appState'
  | 'backups'
  | 'fileHandles'
  | 'deletedProjects';

export const STORE_NAMES: readonly StoreName[] = [
  'projectList',
  'projects',
  'blobs',
  'settings',
  'viewState',
  'appState',
  'backups',
  'fileHandles',
  'deletedProjects',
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
  // All writes in one transaction, so a crash leaves either the old copy or the new one, never half.
  write(writes: readonly Write[]): Promise<void>;
};

/** The database and channel name for this app folder, so two copies on one site never share storage. */
export function storageName(pageUrl: string): string {
  return `robotblocks:${new URL('./', pageUrl).pathname}`;
}
