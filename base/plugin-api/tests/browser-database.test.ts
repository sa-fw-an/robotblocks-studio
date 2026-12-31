import { expect, test } from 'vitest';
import { requestResult, writeCommitted } from '../src/index';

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
