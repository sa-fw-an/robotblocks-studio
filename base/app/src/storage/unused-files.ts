import type { Project } from '@rbs/plugin-api';
import { STORE_NAMES } from './database';
import type { Database, Write } from './database';

// A stored file's key is its content hash: SHA-256 as 64 hex letters (05 §3.4).
const HASH_IN_TEXT = /[0-9a-f]{64}/g;

function hashesIn(value: unknown): string[] {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.match(HASH_IN_TEXT) ?? [];
}

// Projects, backups, each project's trash and My Blocks can all name a file. Any hash written
// anywhere outside the files themselves counts as used, so a place that is easy to forget never loses one.
async function findUsedHashes(database: Database): Promise<Set<string>> {
  const used = new Set<string>();
  for (const store of STORE_NAMES) {
    if (store === 'blobs') continue;
    const rows = await database.readAll(store);
    for (const [, value] of rows) hashesIn(value).forEach((hash) => used.add(hash));
  }
  return used;
}

/** Deletes the stored files (blobs) that no stored data and not the open project use (10 §7.1). Gives back how many. */
export async function deleteUnusedFiles(
  database: Database,
  readOpenProject: () => Project,
): Promise<number> {
  // The files are listed first, so a file stored while the rest is read is never on the list.
  const fileHashes = await database.readKeys('blobs');
  const used = await findUsedHashes(database);
  // The open project is read last, so a file just added to it, not saved yet, is kept.
  hashesIn(readOpenProject()).forEach((hash) => used.add(hash));
  const unused = fileHashes.filter((hash) => !used.has(hash));
  const writes: Write[] = unused.map((hash) => ({ store: 'blobs', key: hash, remove: true }));
  await database.write(writes);
  return unused.length;
}

// Never settles, so a lock asked for with it is held until the tab closes.
function holdUntilTabCloses(): Promise<never> {
  return new Promise<never>(() => undefined);
}

/** Runs `cleanUp` only when no other tab of this app is open, since another tab may use a file it hasn't saved yet. Then holds a shared lock, so later tabs know this one is open. */
export async function whenOnlyTab(lockName: string, cleanUp: () => Promise<unknown>) {
  // Web Locks are missing over plain http (10 §13); then nothing is cleaned up.
  if (!('locks' in navigator)) return;
  await navigator.locks.request(lockName, { ifAvailable: true }, async (lock) => {
    if (lock !== null) await cleanUp();
  });
  void navigator.locks.request(lockName, { mode: 'shared' }, holdUntilTabCloses);
}
