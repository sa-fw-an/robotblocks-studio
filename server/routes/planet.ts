import type { Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import type { Feature, RouteRequest } from '../routes.ts';
import { makeChangeRoutes } from './planet-change-routes.ts';
import { readEntry, readTag } from './planet-input.ts';
import type { Entry } from './planet-input.ts';
import { hashText, makeOwnerKey, makeProjectId } from './planet-keys.ts';
import {
  PAGE_SIZE,
  addProject,
  findVisibleProject,
  isVisibleProject,
  listProjects,
  openPlanetStore,
  storedBytes,
} from './planet-store.ts';
import type { ListQuery } from './planet-store.ts';
import { NOT_FOUND, TOO_MANY, idOf } from './planet-parts.ts';
import type { PlanetParts } from './planet-parts.ts';

const HOUR_MS = 60 * 60 * 1000;
// Enough for a class sharing their work in one lesson, too few to fill the list with junk.
const PUBLISHES_PER_HOUR = { most: 20, windowMs: HOUR_MS };
const REPORTS_PER_HOUR = { most: 20, windowMs: HOUR_MS };
const MOST_SEARCH_CHARS = 100;
const MOST_PAGES = 1000;
const DEFAULT_DATA_DIR = 'data';
// Enough for thousands of projects, small enough for a little server's disk. PLANET_MAX_BYTES changes it.
const DEFAULT_MAX_BYTES = 500_000_000;

const BAD_QUERY: Reply = { status: 400, body: { error: 'bad-query' } };
const FULL: Reply = { status: 507, body: { error: 'planet-full' } };

function readMaxBytes(text: string | undefined): number {
  if (text === undefined || text === '') return DEFAULT_MAX_BYTES;
  const bytes = Number(text);
  if (!Number.isInteger(bytes) || bytes < 1) {
    throw new Error(`PLANET_MAX_BYTES must be a whole number above 0, not "${text}"`);
  }
  return bytes;
}

function isFull(parts: PlanetParts, entry: Entry): boolean {
  const entryBytes = entry.file.length + (entry.thumbnail?.length ?? 0);
  return storedBytes(parts.database) + entryBytes > parts.maxBytes;
}

// A remix records the project it came from, which must be one others can see.
function publish(parts: PlanetParts, request: RouteRequest, remixedFrom: string | null): Reply {
  if (!parts.mayPublish(request.callerAddress)) return TOO_MANY;
  if (remixedFrom !== null && !isVisibleProject(parts.database, remixedFrom)) {
    return NOT_FOUND;
  }
  const entry = readEntry(request.body);
  if (!entry.isOk) return { status: 400, body: { error: entry.error } };
  if (isFull(parts, entry.value)) return FULL;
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

function list(parts: PlanetParts, request: RouteRequest): Reply {
  const query = readListQuery(request.url.searchParams);
  if (query === undefined) return BAD_QUERY;
  const found = listProjects(parts.database, query);
  return {
    status: 200,
    body: { projects: found.slice(0, PAGE_SIZE), hasMore: found.length > PAGE_SIZE },
  };
}

function getOne(parts: PlanetParts, request: RouteRequest): Reply {
  const found = findVisibleProject(parts.database, idOf(request));
  if (found === undefined) return NOT_FOUND;
  const file = Buffer.from(found.file).toString('base64');
  return { status: 200, body: { ...found.summary, file } };
}

/** Sharing projects: publish, list and search, open one, remix, and the owner's and admin's changes. On when `PLANET=on`. */
export const planet: Feature = {
  name: 'planet',
  makeRoutes(environment) {
    if (environment.PLANET !== 'on') return null;
    const dataDir = environment.DATA_DIR ?? '';
    const parts: PlanetParts = {
      database: openPlanetStore(dataDir === '' ? DEFAULT_DATA_DIR : dataDir),
      mayPublish: makeRateLimit(PUBLISHES_PER_HOUR, Date.now),
      mayReport: makeRateLimit(REPORTS_PER_HOUR, Date.now),
      maxBytes: readMaxBytes(environment.PLANET_MAX_BYTES),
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
