/** Waits for a browser database request, giving its result, or failing with `problem` when the browser gives no error. */
export function requestResult<Result>(
  request: IDBRequest<Result>,
  problem: string,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error(problem));
    };
  });
}

/** Waits until the browser has committed a write transaction, not just accepted it. */
export function writeCommitted(transaction: IDBTransaction, problem: string): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => {
      resolve();
    });
    // Only the abort: a refused request fires its error event before the transaction knows why, as when the disk is full.
    transaction.addEventListener('abort', () => {
      reject(transaction.error ?? new Error(problem));
    });
  });
}
