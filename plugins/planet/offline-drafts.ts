import { keepDatabaseOpen, requestResult, writeCommitted } from '@rbs/plugin-api';
import type { BeginTransaction } from '@rbs/plugin-api';
import { fieldsOf } from './read-fields';
import type { NewProject } from './project-calls';

/** Something saved while offline, waiting to go to Planet: a new project to make, or a new version of one. */
export type Draft =
  | {
      kind: 'make';
      id: string;
      repoName: string;
      created: string;
      project: NewProject;
      // Who was signed in when it was tracked. Missing when nobody was, and in drafts from before this was kept.
      username?: string | undefined;
    }
  | {
      kind: 'version';
      id: string;
      repoName: string;
      created: string;
      message: string;
      save: string;
    };

/** The drafts kept in this browser while offline, oldest first. */
export type DraftStorage = {
  list(): Promise<Draft[]>;
  /** Keeps a draft. Gives back false, keeping nothing, when its project already has the most versions waiting. */
  add(draft: Draft): Promise<boolean>;
  remove(id: string): Promise<void>;
  /** Moves every draft of a waiting project to the repo it was made as. */
  rename(from: string, to: string): Promise<void>;
};

/** How many versions of one project may wait offline. More would be a lot to send at once when back online. */
export const MOST_WAITING_VERSIONS = 5;

const DATABASE_VERSION = 1;
const DRAFTS = 'drafts';
const REQUEST_FAILED = 'A draft request failed';

// Two copies of the app in different folders of one site keep their drafts apart, like their projects.
function databaseName(): string {
  return `robotblocks-planet-drafts:${new URL('./', location.href).pathname}`;
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(databaseName(), DATABASE_VERSION);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(DRAFTS, { keyPath: 'id' });
  };
  return requestResult(request, REQUEST_FAILED);
}

// Browser storage can hold anything: a row counts as a draft only with the fields every draft has.
function isDraft(value: unknown): value is Draft {
  const fields = fieldsOf(value);
  if (fields === undefined) return false;
  const { id, repoName, created, kind } = fields;
  const hasNames = typeof id === 'string' && typeof repoName === 'string';
  if (!hasNames || typeof created !== 'string') return false;
  if (kind === 'make') return fieldsOf(fields.project) !== undefined;
  return kind === 'version' && typeof fields.save === 'string';
}

async function listIn(store: IDBObjectStore): Promise<Draft[]> {
  const rows: unknown[] = await requestResult(store.getAll(), REQUEST_FAILED);
  return rows.filter(isDraft).sort((first, second) => first.created.localeCompare(second.created));
}

function countWaiting(drafts: readonly Draft[], repoName: string): number {
  return drafts.filter((draft) => draft.kind === 'version' && draft.repoName === repoName).length;
}

// Runs one change in a write transaction, and ends once the browser has committed it.
async function change(
  begin: BeginTransaction,
  work: (store: IDBObjectStore) => Promise<boolean>,
): Promise<boolean> {
  const transaction = await begin(DRAFTS, 'readwrite');
  const commit = writeCommitted(transaction, 'A draft write failed');
  const isDone = await work(transaction.objectStore(DRAFTS));
  await commit;
  return isDone;
}

async function add(store: IDBObjectStore, draft: Draft): Promise<boolean> {
  const drafts = await listIn(store);
  if (draft.kind === 'version' && countWaiting(drafts, draft.repoName) >= MOST_WAITING_VERSIONS) {
    return false;
  }
  store.put(draft);
  return true;
}

async function rename(store: IDBObjectStore, from: string, to: string): Promise<boolean> {
  for (const draft of await listIn(store)) {
    if (draft.repoName === from) store.put({ ...draft, repoName: to });
  }
  return true;
}

/** Opens the browser database that keeps drafts. It is apart from the app's own, so the base never needs to know about it. */
export async function openDraftStorage(): Promise<DraftStorage> {
  const begin = await keepDatabaseOpen(openDatabase);
  return {
    list: async () => listIn((await begin(DRAFTS)).objectStore(DRAFTS)),
    add: (draft) => change(begin, (store) => add(store, draft)),
    remove: async (id) => {
      await change(begin, (store) => {
        store.delete(id);
        return Promise.resolve(true);
      });
    },
    rename: async (from, to) => {
      await change(begin, (store) => rename(store, from, to));
    },
  };
}
