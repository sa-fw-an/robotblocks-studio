// Just enough of the browser's IndexedDB, kept in maps, for the save point storage to run in a test.
// As in a browser, requests finish later, and write transactions take turns.

type Listener = () => void;

class FakeTarget {
  private listeners = new Map<string, Listener[]>();

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

class FakeRequest extends FakeTarget {
  result: unknown = undefined;
  error: Error | null = null;
  onsuccess: Listener | null = null;
  onerror: Listener | null = null;
  onupgradeneeded: Listener | null = null;
}

class FakeTransaction extends FakeTarget {
  error: Error | null = null;
  private pending = 0;

  constructor(
    private readonly database: FakeDatabase,
    private readonly isAborted: boolean,
    private readonly turn: { ready: Promise<void>; finish: () => void },
  ) {
    super();
  }

  objectStore(name: string): FakeObjectStore {
    return new FakeObjectStore(this, this.database.rows(name));
  }

  request(work: () => unknown): FakeRequest {
    const request = new FakeRequest();
    this.pending += 1;
    void this.turn.ready.then(() => {
      setTimeout(() => {
        request.result = work();
        this.pending -= 1;
        request.onsuccess?.();
        setTimeout(() => {
          this.finishIfDone();
        });
      });
    });
    return request;
  }

  private finishIfDone(): void {
    if (this.pending > 0) return;
    this.turn.finish();
    // A full disk shows up as an abort with a QuotaExceededError, after the requests themselves succeeded.
    if (this.isAborted) {
      this.error = new DOMException('The disk is full', 'QuotaExceededError');
      this.fire('abort');
      return;
    }
    this.fire('complete');
  }
}

class FakeObjectStore {
  constructor(
    private readonly transaction: FakeTransaction,
    private readonly rows: Map<string, unknown>,
  ) {}

  get(key: string): FakeRequest {
    return this.transaction.request(() => structuredClone(this.rows.get(key)));
  }

  put(value: unknown, key: string): FakeRequest {
    return this.transaction.request(() => this.rows.set(key, structuredClone(value)));
  }
}

class FakeDatabase {
  private stores = new Map<string, Map<string, unknown>>();
  // A test sets this to make every write fail as a full disk does.
  isFull = false;
  private lastWrite = Promise.resolve();

  createObjectStore(name: string): void {
    this.stores.set(name, new Map());
  }

  rows(name: string): Map<string, unknown> {
    const rows = this.stores.get(name);
    if (rows === undefined) throw new Error(`There is no store called ${name}`);
    return rows;
  }

  transaction(_stores: string | string[], mode = 'readonly'): FakeTransaction {
    if (mode !== 'readwrite') {
      const turn = { ready: Promise.resolve(), finish: () => undefined };
      return new FakeTransaction(this, false, turn);
    }
    const ready = this.lastWrite;
    let finish: () => void = () => undefined;
    this.lastWrite = new Promise((resolve) => {
      finish = resolve;
    });
    return new FakeTransaction(this, this.isFull, { ready, finish });
  }
}

/** A fresh fake IndexedDB with one database, which the test can reach to fill or break. */
export function makeFakeIndexedDb() {
  const database = new FakeDatabase();
  let isMade = false;
  const open = () => {
    const request = new FakeRequest();
    request.result = database;
    setTimeout(() => {
      if (!isMade) request.onupgradeneeded?.();
      isMade = true;
      request.onsuccess?.();
    });
    return request;
  };
  return { indexedDB: { open }, database };
}
