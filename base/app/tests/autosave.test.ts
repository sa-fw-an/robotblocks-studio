// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { connectProgram } from '../src/index';
import type { SaveState } from '../src/index';
import { startAutosave } from '../src/storage/autosave';
import { makeLastMomentCopies } from '../src/storage/last-moment-copy';
import type { LastMomentCopies } from '../src/storage/last-moment-copy';
import { makeMemoryDatabase } from './memory-database';
import { addSwim, makeProgram, messagesDelivered, startSea } from './test-base';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function startAutosaving(copies = makeLastMomentCopies('test')) {
  const kernel = await startSea();
  const program = makeProgram(kernel);
  const source = connectProgram(program, kernel.messages);
  const database = makeMemoryDatabase();
  const autosave = startAutosave({ database, source, program, appVersion: '2.0.0', copies });
  const states: SaveState[] = [];
  autosave.onSaveState((state) => states.push(state));
  return { database, program, source, autosave, states };
}

function storedText(database: ReturnType<typeof makeMemoryDatabase>): unknown {
  return database.stores.get('projects')?.get('p1');
}

test('a change is saved 1 s after the last edit step', async () => {
  const { database, program, source } = await startAutosaving();

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(900);
  expect(storedText(database)).toBeUndefined();
  await vi.advanceTimersByTimeAsync(100);

  expect(storedText(database)).toBe(program.save());
});

test('edits that keep coming are saved at least every 5 s', async () => {
  const { database, source } = await startAutosaving();

  for (let i = 0; i < 6; i++) {
    source.apply(addSwim(`b${i}`));
    await messagesDelivered();
    await vi.advanceTimersByTimeAsync(900);
  }

  expect(storedText(database)).toContain('"b4"');
});

test('closing the tab saves a waiting change at once', async () => {
  const { database, program, source } = await startAutosaving();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  window.dispatchEvent(new Event('pagehide'));
  await vi.advanceTimersByTimeAsync(0);

  expect(storedText(database)).toBe(program.save());
});

test('each autosave updates the last-changed time and says Saving, then Saved', async () => {
  vi.setSystemTime(new Date('2026-10-01T09:00:00Z'));
  const { program, source, states } = await startAutosaving();

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  expect(program.read().modified).toBe('2026-10-01T09:00:01.000Z');
  expect(states).toEqual(['saving', 'saved']);
});

test('each autosave writes the version of the app that saved it', async () => {
  const { database, source } = await startAutosaving();

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  expect(JSON.parse(String(storedText(database)))).toMatchObject({ app: '2.0.0' });
});

test('A quota error never loses the open project', async () => {
  const { database, program, source, states } = await startAutosaving();
  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  expect(states).toEqual(['saving', 'failed']);
  expect(program.read().blocks.b1).toBeDefined();
});

test('flush saves a waiting change now, and does nothing when nothing is waiting', async () => {
  const { database, source, autosave, states } = await startAutosaving();
  await autosave.flush();
  expect(states).toEqual([]);

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await autosave.flush();

  expect(storedText(database)).toContain('"b1"');
});

test('opening a project saves nothing, so its last-changed time stays as it was', async () => {
  const { database, program, states } = await startAutosaving();

  program.open(program.save());
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(5000);

  expect(storedText(database)).toBeUndefined();
  expect(states).toEqual([]);
});

test('flush fails while the disk is full, and saves the change once there is room', async () => {
  const { database, source, autosave } = await startAutosaving();
  const diskFull = new DOMException('The disk is full', 'QuotaExceededError');
  database.failWith = diskFull;
  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  await expect(autosave.flush()).rejects.toBe(diskFull);
  database.failWith = undefined;
  await autosave.flush();

  expect(storedText(database)).toContain('"b1"');
});

test('flush during a save that is being written ends only once the change is stored', async () => {
  const { database, source, autosave } = await startAutosaving();
  const write = database.write.bind(database);
  database.write = async (writes) => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    await write(writes);
  };
  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  const flushed = autosave.flush().then(() => storedText(database));
  await vi.advanceTimersByTimeAsync(200);

  expect(await flushed).toContain('"b1"');
});

test('a change made while a save is being written is saved too', async () => {
  const { database, source } = await startAutosaving();
  const write = database.write.bind(database);
  database.write = async (writes) => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    await write(writes);
  };
  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1050);

  source.apply(addSwim('b2'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1200);

  expect(storedText(database)).toContain('"b2"');
});

test('a saved change leaves no copy behind, which could bring back a deleted project', async () => {
  const { source } = await startAutosaving();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  window.dispatchEvent(new Event('pagehide'));
  expect(localStorage).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(0);

  expect(localStorage).toHaveLength(0);
});

test('dropping a change that could not be saved takes "Not saved" away', async () => {
  const { database, source, autosave } = await startAutosaving();
  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');
  source.apply(addSwim('b1'));
  await messagesDelivered();
  await autosave.saveInBackground();
  expect(autosave.readSaveState()).toBe('failed');

  autosave.dropWaitingChange();

  expect(autosave.readSaveState()).toBe('saved');
});

test('a save that failed on a full disk is tried again by itself, without a new edit', async () => {
  const { database, source, states } = await startAutosaving();
  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');
  source.apply(addSwim('b1'));
  await messagesDelivered();
  await vi.advanceTimersByTimeAsync(1000);

  database.failWith = undefined;
  await vi.advanceTimersByTimeAsync(5000);

  expect(storedText(database)).toContain('"b1"');
  expect(states).toEqual(['saving', 'failed', 'saved']);
});

// Whether a page asks before it goes away, now that this autosave has started.
async function startLeaving(copies?: LastMomentCopies) {
  const listen = vi.spyOn(window, 'addEventListener');
  const started = await startAutosaving(copies);
  // Asked straight, as the autosaves of the other tests still listen to this page too.
  const answer = listen.mock.calls.find(([name]) => name === 'beforeunload')?.[1];
  const isAsking = () => {
    const leaving = new Event('beforeunload', { cancelable: true });
    if (typeof answer === 'function') answer(leaving);
    return leaving.defaultPrevented;
  };
  return { ...started, isAsking };
}

test('leaving asks first when the waiting change is too big to keep a copy of at once', async () => {
  const noRoom = { ...makeLastMomentCopies('test'), keep: () => false };
  const { source, isAsking } = await startLeaving(noRoom);
  expect(isAsking()).toBe(false);

  source.apply(addSwim('b1'));
  await messagesDelivered();

  expect(isAsking()).toBe(true);
});

test('leaving the page asks first only while a change could not be saved', async () => {
  const { database, source, autosave, isAsking } = await startLeaving();
  source.apply(addSwim('b1'));
  await messagesDelivered();
  expect(isAsking()).toBe(false);

  database.failWith = new DOMException('The disk is full', 'QuotaExceededError');
  await autosave.saveInBackground();
  expect(isAsking()).toBe(true);

  database.failWith = undefined;
  await autosave.saveInBackground();
  expect(isAsking()).toBe(false);
});
