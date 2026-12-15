import type { DatabaseSync } from 'node:sqlite';
import type { Entry } from './planet-input.ts';
import { storedBytes } from './planet-store.ts';
import type { Reply } from '../json.ts';
import type { IsAllowed } from '../rate-limit.ts';
import type { RouteRequest } from '../routes.ts';

/** What every Planet route shares: the database, the rate limits, the most bytes it keeps, the admin key (empty when none is set), and the secret that hashes who reported. */
export type PlanetParts = {
  database: DatabaseSync;
  mayPublish: IsAllowed;
  mayReport: IsAllowed;
  maxBytes: number;
  adminKey: string;
  reportSecret: string;
};

/** The answer when there is no such project, or others can't see it. */
export const NOT_FOUND: Reply = { status: 404, body: { error: 'not-found' } };

/** The answer when one IP address calls a limited route too often. */
export const TOO_MANY: Reply = { status: 429, body: { error: 'too-many' } };

/** The answer when keeping a project would pass PLANET_MAX_BYTES. */
export const FULL: Reply = { status: 507, body: { error: 'planet-full' } };

/** True when keeping this entry would pass the most bytes Planet keeps. `freedBytes` is what the entry replaces: 0 for a new project, the old version's size for an update. */
export function isFull(parts: PlanetParts, entry: Entry, freedBytes: number): boolean {
  const entryBytes = entry.file.length + (entry.thumbnail?.length ?? 0);
  return storedBytes(parts.database) - freedBytes + entryBytes > parts.maxBytes;
}

/** The `id` in the address, like `/planet/project?id=q3Xr0b_Zk1sA`. */
export function idOf(request: RouteRequest): string {
  return request.url.searchParams.get('id') ?? '';
}
