import { readSaveFile, readPublished, readSharedPage } from './planet-answers';
import type { Published, SharedPage } from './planet-answers';

// Long enough to send a big save file on a slow line, short enough that a lost server doesn't hang the window.
const ANSWER_WAIT_MS = 30_000;

// The server's error codes, and this plugin's text key under `problems` for each. Any other is `other`.
const PROBLEMS: Readonly<Record<string, string>> = {
  'too-many': 'tooMany',
  'wrong-key': 'wrongKey',
  'not-found': 'notFound',
  'bad-title': 'badTitle',
  'bad-description': 'badDescription',
  'bad-tags': 'badTags',
  'bad-file': 'badFile',
  'bad-thumbnail': 'badThumbnail',
  'too-big': 'badFile',
  'planet-full': 'planetFull',
};

/** A call's answer: its value, or a text key under `problems` that says what went wrong. */
export type Answer<Value> = { isOk: true; value: Value } | { isOk: false; problem: string };

/** What a project is published or updated with. `file` is the save file as base64. */
export type Entry = {
  title: string;
  description: string;
  tags: string[];
  file: string;
  thumbnail: string | null;
};

/** What a list page asks for: words, a tag, the order, and the page from 1. */
export type ListQuery = { text: string; tag: string; order: 'newest' | 'remixed'; page: number };

function problemOf(answer: unknown): string {
  const code =
    typeof answer === 'object' && answer !== null && 'error' in answer ? answer.error : '';
  const key = typeof code === 'string' && Object.hasOwn(PROBLEMS, code) ? PROBLEMS[code] : 'other';
  return `problems.${key ?? 'other'}`;
}

// Calls with a body send JSON, as the server asks of every call that changes something.
async function ask(address: string, path: string, body?: object): Promise<Answer<unknown>> {
  const signal = AbortSignal.timeout(ANSWER_WAIT_MS);
  const options =
    body === undefined
      ? { signal }
      : {
          signal,
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        };
  try {
    const response = await fetch(`${address}${path}`, options);
    const answer: unknown = await response.json();
    if (response.ok) return { isOk: true, value: answer };
    return { isOk: false, problem: problemOf(answer) };
  } catch {
    // No server, a timeout and a broken answer all mean the same to the person: the server does not answer.
    return { isOk: false, problem: 'problems.noAnswer' };
  }
}

// An answer that comes back but isn't what the route gives is a server problem too.
function checked<Value>(
  answer: Answer<unknown>,
  read: (value: unknown) => Value | undefined,
): Answer<Value> {
  if (!answer.isOk) return answer;
  const value = read(answer.value);
  if (value === undefined) return { isOk: false, problem: 'problems.other' };
  return { isOk: true, value };
}

const nothing = (): true => true;

/** One page of the projects others share. */
export async function listShared(address: string, query: ListQuery): Promise<Answer<SharedPage>> {
  const search = new URLSearchParams({ ...query, page: String(query.page) });
  return checked(await ask(address, `/planet/projects?${search.toString()}`), readSharedPage);
}

/** A shared project's save file, as base64. */
export async function fetchSaveFile(address: string, id: string): Promise<Answer<string>> {
  return checked(await ask(address, `/planet/project?id=${encodeURIComponent(id)}`), readSaveFile);
}

/** Publishes a project, as a remix of `remixOf` when given. Gives back its id and owner key. */
export async function publishShared(
  address: string,
  entry: Entry,
  remixOf: string | null,
): Promise<Answer<Published>> {
  const path =
    remixOf === null ? '/planet/publish' : `/planet/remix?id=${encodeURIComponent(remixOf)}`;
  return checked(await ask(address, path, entry), readPublished);
}

/** Puts a new entry in place of a project this browser published. */
export async function updateShared(
  address: string,
  mine: { id: string; ownerKey: string },
  entry: Entry,
): Promise<Answer<true>> {
  const path = `/planet/update?id=${encodeURIComponent(mine.id)}`;
  return checked(await ask(address, path, { ...entry, ownerKey: mine.ownerKey }), nothing);
}

/** Deletes a project this browser published. */
export async function deleteShared(
  address: string,
  mine: { id: string; ownerKey: string },
): Promise<Answer<true>> {
  const path = `/planet/delete?id=${encodeURIComponent(mine.id)}`;
  return checked(await ask(address, path, { ownerKey: mine.ownerKey }), nothing);
}

/** Reports a project as unkind or unsafe. */
export async function reportShared(address: string, id: string): Promise<Answer<true>> {
  return checked(await ask(address, `/planet/report?id=${encodeURIComponent(id)}`, {}), nothing);
}
