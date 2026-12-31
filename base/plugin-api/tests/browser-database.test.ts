import { expect, test, vi } from 'vitest';
import { keepDatabaseOpen, requestResult, writeCommitted } from '../src/index';

class FakeTransaction extends EventTarget {
  error: DOMException | null = null;
}

// The browser tells the transaction of a refused request first, and gives the transaction its error only when it aborts.
test('a request the full disk refuses fails the write with the quota error', async () => {
  const transaction = new FakeTransaction();
  const writing = writeCommitted(transaction as unknown as IDBTransaction, 'The write failed');

  transaction.dispatchEvent(new Event('error'));
  transaction.error = new DOMException('The disk is full', 'QuotaExceededError');
  transaction.dispatchEvent(new Event('abort'));

  await expect(writing).rejects.toBe(transaction.error);
});

test('a read the browser refuses fails, instead of waiting forever', async () => {
  const request = { error: null, onsuccess: null, onerror: null as (() => void) | null };
  const reading = requestResult(request as unknown as IDBRequest<string>, 'The read failed');

  request.onerror?.();

  await expect(reading).rejects.toThrow('The read failed');
});

// One connection, which refuses to start anything once closed, by the app or by the browser itself.
function makeConnection(name: string) {
  const connection = {
    isOpen: true,
    onversionchange: null as (() => void) | null,
    close: () => {
      connection.isOpen = false;
    },
    transaction: (store: string) => {
      if (!connection.isOpen) throw new DOMException('It is closing', 'InvalidStateError');
      return `${store} on ${name}`;
    },
  };
  return connection;
}

type Connection = ReturnType<typeof makeConnection>;

// Gives out these connections in turn, or fails to open where there is an error.
async function keepOpen(...results: (Connection | Error)[]) {
  const open = vi.fn(() => {
    const result = results.shift() ?? new Error('Opened too often');
    if (result instanceof Error) return Promise.reject(result);
    return Promise.resolve(result as unknown as IDBDatabase);
  });
  return { open, begin: await keepDatabaseOpen(open) };
}

test('a connection the browser closed is opened again once, for all who wait, in their order', async () => {
  const first = makeConnection('first');
  const { open, begin } = await keepOpen(first, makeConnection('second'));
  first.close();
  const started: unknown[] = [];

  await Promise.all(['a', 'b', 'c'].map(async (store) => started.push(await begin(store))));

  expect(started).toEqual(['a on second', 'b on second', 'c on second']);
  expect(open).toHaveBeenCalledTimes(2);
});

test('a database let go for a newer version is never opened again', async () => {
  const connection = makeConnection('first');
  const { open, begin } = await keepOpen(connection, makeConnection('second'));

  connection.onversionchange?.();

  await expect(begin('a')).rejects.toThrow('closing');
  expect(open).toHaveBeenCalledTimes(1);
});

test('a database that will not stay open fails after three connections', async () => {
  const connections = ['first', 'second', 'third', 'fourth'].map(makeConnection);
  for (const connection of connections) connection.close();
  const { open, begin } = await keepOpen(...connections);

  await expect(begin('a')).rejects.toThrow('closing');
  expect(open).toHaveBeenCalledTimes(3);
});

test('when opening again fails, that call fails and the next one tries again', async () => {
  const first = makeConnection('first');
  const { begin } = await keepOpen(first, new Error('No storage now'), makeConnection('second'));
  first.close();

  await expect(begin('a')).rejects.toThrow('No storage now');
  expect(await begin('b')).toBe('b on second');
});

test('a store that is not there fails without opening the database again', async () => {
  const connection = makeConnection('first');
  connection.transaction = () => {
    throw new DOMException('No such store', 'NotFoundError');
  };
  const { open, begin } = await keepOpen(connection, makeConnection('second'));

  await expect(begin('a')).rejects.toThrow('No such store');
  expect(open).toHaveBeenCalledTimes(1);
});
