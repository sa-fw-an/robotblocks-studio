import type { DatabaseSync } from 'node:sqlite';
import type { Reply } from '../json.ts';
import type { IsAllowed } from '../rate-limit.ts';
import type { RouteRequest } from '../routes.ts';

/** What every Planet route shares: the database, the rate limits, the most bytes it keeps, and the admin key (empty when none is set). */
export type PlanetParts = {
  database: DatabaseSync;
  mayPublish: IsAllowed;
  mayReport: IsAllowed;
  maxBytes: number;
  adminKey: string;
};

/** The answer when there is no such project, or others can't see it. */
export const NOT_FOUND: Reply = { status: 404, body: { error: 'not-found' } };

/** The answer when one IP address calls a limited route too often. */
export const TOO_MANY: Reply = { status: 429, body: { error: 'too-many' } };

/** The `id` in the address, like `/planet/project?id=q3Xr0b_Zk1sA`. */
export function idOf(request: RouteRequest): string {
  return request.url.searchParams.get('id') ?? '';
}
