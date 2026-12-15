import type { ServerCheckService } from '../server-check/services';
import {
  readHistory,
  readPublished,
  readSavedNumber,
  readSaveFile,
  readSharedPage,
} from './planet-answers';
import type { History, Published, SharedPage } from './planet-answers';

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
  'bad-message': 'badMessage',
  'too-big': 'badFile',
  'planet-full': 'planetFull',
  'no-answer': 'noAnswer',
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

/** A new version for Save this moment: its message, and the save file as base64 with its picture. */
export type Moment = { message: string; file: string; thumbnail: string | null };

/** Where a remix comes from: a shared project, and the number of its version (null: its newest). */
export type RemixSource = { sharedId: string; version: number | null };

/** What a list page asks for: words, a tag, the order, and the page from 1. */
export type ListQuery = { text: string; tag: string; order: 'newest' | 'remixed'; page: number };

function problemOf(error: string): string {
  const key = Object.hasOwn(PROBLEMS, error) ? PROBLEMS[error] : undefined;
  return `problems.${key ?? 'other'}`;
}

async function ask(
  server: ServerCheckService,
  path: string,
  body?: object,
): Promise<Answer<unknown>> {
  const answer = await server.call(path, { body, waitMs: ANSWER_WAIT_MS });
  if (answer.isOk) return answer;
  return { isOk: false, problem: problemOf(answer.error) };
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
export async function listShared(
  server: ServerCheckService,
  query: ListQuery,
): Promise<Answer<SharedPage>> {
  const search = new URLSearchParams({ ...query, page: String(query.page) });
  return checked(await ask(server, `/planet/projects?${search.toString()}`), readSharedPage);
}

/** A shared project's save file, as base64. */
export async function fetchSaveFile(
  server: ServerCheckService,
  id: string,
): Promise<Answer<string>> {
  return checked(await ask(server, `/planet/project?id=${encodeURIComponent(id)}`), readSaveFile);
}

function remixPath({ sharedId, version }: RemixSource): string {
  const search = new URLSearchParams({ id: sharedId });
  if (version !== null) search.set('version', String(version));
  return `/planet/remix?${search.toString()}`;
}

/** Publishes a project, as a remix of `remixOf` when given. Gives back its id and owner key. */
export async function publishShared(
  server: ServerCheckService,
  entry: Entry,
  remixOf: RemixSource | null,
): Promise<Answer<Published>> {
  const path = remixOf === null ? '/planet/publish' : remixPath(remixOf);
  return checked(await ask(server, path, entry), readPublished);
}

/** A shared project and its saved versions, newest first. */
export async function fetchHistory(
  server: ServerCheckService,
  id: string,
): Promise<Answer<History>> {
  return checked(await ask(server, `/planet/versions?id=${encodeURIComponent(id)}`), readHistory);
}

/** One saved version's save file, as base64. */
export async function fetchVersionFile(
  server: ServerCheckService,
  id: string,
  version: number,
): Promise<Answer<string>> {
  const search = new URLSearchParams({ id, version: String(version) });
  return checked(await ask(server, `/planet/version?${search.toString()}`), readSaveFile);
}

/** Saves a new version of a project this browser published. Gives back its number. */
export async function saveMoment(
  server: ServerCheckService,
  mine: { id: string; ownerKey: string },
  moment: Moment,
): Promise<Answer<number>> {
  const path = `/planet/save?id=${encodeURIComponent(mine.id)}`;
  return checked(await ask(server, path, { ...moment, ownerKey: mine.ownerKey }), readSavedNumber);
}

/** Puts a new entry in place of a project this browser published. */
export async function updateShared(
  server: ServerCheckService,
  mine: { id: string; ownerKey: string },
  entry: Entry,
): Promise<Answer<true>> {
  const path = `/planet/update?id=${encodeURIComponent(mine.id)}`;
  return checked(await ask(server, path, { ...entry, ownerKey: mine.ownerKey }), nothing);
}

/** Deletes a project this browser published. */
export async function deleteShared(
  server: ServerCheckService,
  mine: { id: string; ownerKey: string },
): Promise<Answer<true>> {
  const path = `/planet/delete?id=${encodeURIComponent(mine.id)}`;
  return checked(await ask(server, path, { ownerKey: mine.ownerKey }), nothing);
}

/** Reports a project as unkind or unsafe. */
export async function reportShared(server: ServerCheckService, id: string): Promise<Answer<true>> {
  return checked(await ask(server, `/planet/report?id=${encodeURIComponent(id)}`, {}), nothing);
}
