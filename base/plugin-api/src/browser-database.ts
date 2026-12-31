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

/** Starts a transaction on a kept connection. */
export type BeginTransaction = (
  stores: string | string[],
  mode?: IDBTransactionMode,
) => Promise<IDBTransaction>;

// Each time may meet the browser closing the new connection too, so it ends.
const MOST_REOPENS = 2;

function isClosed(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'InvalidStateError';
}

/** Opens a browser database and keeps it open: Chrome and iPhone Safari sometimes close one by themselves. */
export async function keepDatabaseOpen(
  open: () => Promise<IDBDatabase>,
): Promise<BeginTransaction> {
  let hasLetGo = false;
  let reopening: Promise<void> | undefined;
  const connect = async (): Promise<IDBDatabase> => {
    const opened = await open();
    // A newer version in another tab wants to upgrade: let go for good, so this tab never blocks it.
    opened.onversionchange = () => {
      hasLetGo = true;
      opened.close();
    };
    return opened;
  };
  let database = await connect();
  const reopen = async (): Promise<void> => {
    try {
      database = await connect();
    } finally {
      reopening = undefined;
    }
  };
  return async (stores, mode) => {
    // Only starting is tried again: a write that began may be stored already, or be older than one stored since.
    for (let reopens = 0; ; reopens += 1) {
      try {
        return database.transaction(stores, mode);
      } catch (error) {
        if (!isClosed(error) || hasLetGo || reopens === MOST_REOPENS) throw error;
      }
      reopening ??= reopen();
      await reopening;
    }
  };
}
