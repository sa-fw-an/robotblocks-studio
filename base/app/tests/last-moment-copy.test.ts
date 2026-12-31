// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { withField } from '../src/storage/project-store';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

const LATER = '2999-01-01T00:00:00Z';

// A page with a change that goes away before its save finishes, and what its database holds.
async function leaveBeforeSaving(channelName: string) {
  const page = await startStorage(undefined, undefined, channelName);
  await page.storage.openLastProject();
  await messagesDelivered();
  const stores = structuredClone(page.database.stores);
  page.database.write = () => new Promise(() => undefined);
  page.source.apply(addSwim('b1'));
  await messagesDelivered();
  window.dispatchEvent(new Event('pagehide'));
  const database = makeMemoryDatabase();
  for (const [name, rows] of stores) database.stores.set(name, rows);
  return database;
}

test('a change made just before the page goes away is there at the next start', async () => {
  const database = await leaveBeforeSaving('leaving');

  const next = await startStorage(database, undefined, 'leaving');
  await next.storage.openLastProject();

  expect(next.program.read().blocks.b1).toBeDefined();
  expect(Object.keys(localStorage).filter((name) => name.startsWith('leaving'))).toEqual([]);
});

test('a change made just before the page goes away waits for a start with room on the disk', async () => {
  const database = await leaveBeforeSaving('leaving-full');
  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');
  const full = await startStorage(database, undefined, 'leaving-full');
  await full.storage.openLastProject().catch(() => undefined);

  database.failWith = undefined;
  const next = await startStorage(database, undefined, 'leaving-full');
  await next.storage.openLastProject();

  expect(next.program.read().blocks.b1).toBeDefined();
});

test('work saved after that by another tab is not replaced by the older change', async () => {
  const database = await leaveBeforeSaving('two-leaving');
  const [[id, text] = ['', '']] = await database.readAll('projects');
  const newer = withField(withField(String(text), 'title', 'Newer'), 'modified', LATER);
  await database.write([{ store: 'projects', key: id, value: newer }]);

  const next = await startStorage(database, undefined, 'two-leaving');
  await next.storage.openLastProject();

  expect(next.program.read().title).toBe('Newer');
});
