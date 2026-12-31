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
    return new FakeObjectStore(this, this.database.data(name));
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

// What one object store holds: its rows by key, where a row's key is if it keeps it inside, and its indexes.
type StoreData = {
  keyPath: string | undefined;
  indexes: Map<string, string>;
  rows: Map<string, unknown>;
};

// Reads a path like `project.id` out of a row.
function readPath(row: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    return typeof value === 'object' && value !== null ? Reflect.get(value, part) : undefined;
  }, row);
}

class FakeObjectStore {
  constructor(
    private readonly transaction: FakeTransaction,
    private readonly data: StoreData,
  ) {}

  get(key: string): FakeRequest {
    return this.transaction.request(() => structuredClone(this.data.rows.get(key)));
  }

  getAll(): FakeRequest {
    return this.transaction.request(() => structuredClone([...this.data.rows.values()]));
  }

  put(value: unknown, key?: string): FakeRequest {
    const rowKey = this.data.keyPath === undefined ? key : readPath(value, this.data.keyPath);
    return this.transaction.request(() =>
      this.data.rows.set(String(rowKey), structuredClone(value)),
    );
  }

  delete(key: string): FakeRequest {
    return this.transaction.request(() => this.data.rows.delete(key));
  }

  index(name: string) {
    const path = this.data.indexes.get(name) ?? '';
    const rowsWith = (wanted: unknown) =>
      [...this.data.rows.values()].filter((row) => readPath(row, path) === wanted);
    return {
      getAll: (wanted: unknown) =>
        this.transaction.request(() => structuredClone(rowsWith(wanted))),
    };
  }
}

class FakeDatabase {
  private stores = new Map<string, StoreData>();
  // A test sets this to make every write fail as a full disk does.
  isFull = false;
  // A test sets this to close the connection as a browser does by itself. Opening again clears it.
  isClosed = false;
  private lastWrite = Promise.resolve();

  createObjectStore(name: string, options: { keyPath?: string } = {}) {
    const data: StoreData = { keyPath: options.keyPath, indexes: new Map(), rows: new Map() };
    this.stores.set(name, data);
    return {
      createIndex: (index: string, path: string) => data.indexes.set(index, path),
    };
  }

  /** The rows of one store, so a test can look at what is kept or put a bad row in. */
  rows(name: string): Map<string, unknown> {
    return this.data(name).rows;
  }

  data(name: string): StoreData {
    const data = this.stores.get(name);
    if (data === undefined) throw new Error(`There is no store called ${name}`);
    return data;
  }

  transaction(_stores: string | string[], mode = 'readonly'): FakeTransaction {
    if (this.isClosed) throw new DOMException('It is closing', 'InvalidStateError');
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
      database.isClosed = false;
      request.onsuccess?.();
    });
    return request;
  };
  return { indexedDB: { open }, database };
}
