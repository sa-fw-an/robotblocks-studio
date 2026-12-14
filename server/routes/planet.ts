import type { JsonValue, Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import type { Feature, Request } from '../routes.ts';
import { makeChangeRoutes } from './planet-change-routes.ts';
import { readEntry, readTag } from './planet-input.ts';
import { hashText, makeOwnerKey, makeProjectId } from './planet-keys.ts';
import {
  PAGE_SIZE,
  addProject,
  findVisibleProject,
  listProjects,
  openPlanetStore,
} from './planet-store.ts';
import type { ListQuery } from './planet-store.ts';
import { NOT_FOUND, TOO_MANY, idOf } from './planet-parts.ts';
import type { PlanetParts } from './planet-parts.ts';

const HOUR_MS = 60 * 60 * 1000;
// Enough for a class sharing their work in one lesson, too few to fill the list with junk.
const PUBLISHES_PER_HOUR = 20;
const REPORTS_PER_HOUR = 20;
const MOST_SEARCH_CHARS = 100;
const MOST_PAGES = 1000;
const DEFAULT_DATA_DIR = 'data';

const BAD_QUERY: Reply = { status: 400, body: { error: 'bad-query' } };

// A remix records the project it came from, which must be one others can see.
function publish(parts: PlanetParts, request: Request, remixedFrom: string | null): Reply {
  if (!parts.publishLimit.isAllowed(request.ip, Date.now())) return TOO_MANY;
  if (remixedFrom !== null && findVisibleProject(parts.database, remixedFrom) === undefined) {
    return NOT_FOUND;
  }
  const entry = readEntry(request.body);
  if (!entry.isOk) return { status: 400, body: { error: entry.error } };
  const id = makeProjectId();
  const ownerKey = makeOwnerKey();
  addProject(parts.database, {
    id,
    entry: entry.value,
    ownerKeyHash: hashText(ownerKey),
    remixedFrom,
    now: new Date().toISOString(),
  });
  return { status: 201, body: { id, ownerKey } };
}

function readPage(text: string | null): number | undefined {
  if (text === null) return 1;
  const page = Number(text);
  return Number.isInteger(page) && page >= 1 && page <= MOST_PAGES ? page : undefined;
}

// Every part of the query is optional: no words, no tag, newest first, page 1.
function readListQuery(searchParams: URLSearchParams): ListQuery | undefined {
  const text = (searchParams.get('text') ?? '').trim();
  const tagText = searchParams.get('tag') ?? '';
  const tag = tagText === '' ? '' : readTag(tagText);
  const orderText = searchParams.get('order') ?? 'newest';
  const page = readPage(searchParams.get('page'));
  if (text.length > MOST_SEARCH_CHARS || tag === undefined || page === undefined) return undefined;
  if (orderText !== 'newest' && orderText !== 'remixed') return undefined;
  return { text, tag, order: orderText, page };
}

function list(parts: PlanetParts, request: Request): Reply {
  const query = readListQuery(request.url.searchParams);
  if (query === undefined) return BAD_QUERY;
  const found = listProjects(parts.database, query);
  return {
    status: 200,
    body: { projects: found.slice(0, PAGE_SIZE), hasMore: found.length > PAGE_SIZE },
  };
}

function getOne(parts: PlanetParts, request: Request): Reply {
  const found = findVisibleProject(parts.database, idOf(request));
  if (found === undefined) return NOT_FOUND;
  // This server wrote the text with JSON.stringify, so it reads back as JSON.
  const project = JSON.parse(found.project) as JsonValue;
  return { status: 200, body: { ...found.summary, project } };
}

/** Sharing projects: publish, list and search, open one, remix, and the owner's and admin's changes. On when `PLANET=on`. */
export const planet: Feature = {
  name: 'planet',
  makeRoutes(environment) {
    if (environment.PLANET !== 'on') return null;
    const dataDir = environment.DATA_DIR ?? '';
    const parts: PlanetParts = {
      database: openPlanetStore(dataDir === '' ? DEFAULT_DATA_DIR : dataDir),
      publishLimit: makeRateLimit(PUBLISHES_PER_HOUR, HOUR_MS),
      reportLimit: makeRateLimit(REPORTS_PER_HOUR, HOUR_MS),
      adminKey: environment.ADMIN_KEY ?? '',
    };
    return {
      'POST /planet/publish': (request) => Promise.resolve(publish(parts, request, null)),
      'POST /planet/remix': (request) => Promise.resolve(publish(parts, request, idOf(request))),
      'GET /planet/projects': (request) => Promise.resolve(list(parts, request)),
      'GET /planet/project': (request) => Promise.resolve(getOne(parts, request)),
      ...makeChangeRoutes(parts),
    };
  },
};
