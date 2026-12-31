// Just enough of the browser's IndexedDB, kept in one map, for the drafts storage to run in a test.
// As in a browser, a request finishes later, and a transaction completes after its requests.

type Listener = () => void;

class FakeRequest {
  result: unknown = undefined;
  error: Error | null = null;
  onsuccess: Listener | null = null;
  onerror: Listener | null = null;
  onupgradeneeded: Listener | null = null;
}

class FakeTransaction {
  private pending = 0;
  private listeners = new Map<string, Listener[]>();

  constructor(private readonly rows: Map<string, unknown>) {}

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  objectStore() {
    const rows = this.rows;
    return {
      getAll: () => this.request(() => structuredClone([...rows.values()])),
      put: (row: { id: string }) => this.request(() => rows.set(row.id, structuredClone(row))),
      delete: (id: string) => this.request(() => rows.delete(id)),
    };
  }

  private request(work: () => unknown): FakeRequest {
    const request = new FakeRequest();
    this.pending += 1;
    setTimeout(() => {
      request.result = work();
      this.pending -= 1;
      request.onsuccess?.();
      setTimeout(() => {
        if (this.pending === 0)
          for (const listener of this.listeners.get('complete') ?? []) listener();
      });
    });
    return request;
  }
}

/** A fresh fake IndexedDB with one store of drafts, which the test can look into. */
export function makeFakeDraftsDb() {
  const rows = new Map<string, unknown>();
  const database = {
    // A test sets this to close the connection as a browser does by itself. Opening again clears it.
    isClosed: false,
    createObjectStore: () => ({}),
    transaction: () => {
      if (database.isClosed) throw new DOMException('It is closing', 'InvalidStateError');
      return new FakeTransaction(rows);
    },
  };
  const open = () => {
    const request = new FakeRequest();
    request.result = database;
    setTimeout(() => {
      database.isClosed = false;
      request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  };
  return { indexedDB: { open }, database, rows };
}
