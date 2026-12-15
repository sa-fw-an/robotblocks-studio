import type { DatabaseSync } from 'node:sqlite';
import { NOT_FOUND } from '../json.ts';
import type { Reply } from '../json.ts';
import type { IsAllowed } from '../rate-limit.ts';
import type { RouteRequest } from '../routes.ts';
import { readKey } from './planet-input.ts';
import type { Entry } from './planet-input.ts';
import { isSameSecret } from './planet-keys.ts';
import { findOwnerKeyHash, storedBytes } from './planet-store.ts';

/** What every Planet route shares: the database, the rate limits, the most bytes it keeps, the admin key (empty when none is set), and the secret that hashes who reported. */
export type PlanetParts = {
  database: DatabaseSync;
  mayPublish: IsAllowed;
  maySave: IsAllowed;
  mayReport: IsAllowed;
  maxBytes: number;
  adminKey: string;
  reportSecret: string;
};

/** The answer when keeping a project would pass PLANET_MAX_BYTES. */
export const FULL: Reply = { status: 507, body: { error: 'planet-full' } };

/** The answer when a change worked. */
export const DONE: Reply = { status: 200, body: { ok: true } };

/** The answer when the key sent is not the right one. */
export const WRONG_KEY: Reply = { status: 403, body: { error: 'wrong-key' } };

/** True when keeping this save file and picture would pass the most bytes Planet keeps. `freedBytes` is what they replace: 0 for a new project or version, the newest version's size for an update. */
export function isFull(
  parts: PlanetParts,
  kept: Pick<Entry, 'file' | 'thumbnail'>,
  freedBytes: number,
): boolean {
  const keptBytes = kept.file.length + (kept.thumbnail?.length ?? 0);
  return storedBytes(parts.database) - freedBytes + keptBytes > parts.maxBytes;
}

/** The `id` in the address, like `/planet/project?id=q3Xr0b_Zk1sA`. */
export function idOf(request: RouteRequest): string {
  return request.url.searchParams.get('id') ?? '';
}

/** Undefined when the body holds the project's owner key, else the answer that refuses. Hidden projects count too. */
export function ownerCheck(parts: PlanetParts, request: RouteRequest): Reply | undefined {
  const ownerKeyHash = findOwnerKeyHash(parts.database, idOf(request));
  if (ownerKeyHash === undefined) return NOT_FOUND;
  const ownerKey = readKey(request.body, 'ownerKey');
  if (ownerKey === undefined || !isSameSecret(ownerKey, ownerKeyHash)) return WRONG_KEY;
  return undefined;
}
