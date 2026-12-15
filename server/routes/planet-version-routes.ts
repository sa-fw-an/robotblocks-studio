import { NOT_FOUND, TOO_MANY } from '../json.ts';
import type { Reply } from '../json.ts';
import type { RouteRequest, Routes } from '../routes.ts';
import { readMoment } from './planet-input.ts';
import { FULL, idOf, isFull, ownerCheck } from './planet-parts.ts';
import type { PlanetParts } from './planet-parts.ts';
import { findVisibleSummary } from './planet-store.ts';
import { addVersion, findVersion, listVersions } from './planet-versions.ts';

// Far more than anyone saves by hand, so a runaway page can't fill the disk.
const MOST_VERSIONS = 10_000;

/** The `version` in the address as a whole number from 1, or undefined when it is missing or not one. */
export function versionOf(request: RouteRequest): number | undefined {
  const number = Number(request.url.searchParams.get('version') ?? '');
  return Number.isInteger(number) && number >= 1 && number <= MOST_VERSIONS ? number : undefined;
}

// Save this moment: a new version, with a message, of a project the caller owns.
function save(parts: PlanetParts, request: RouteRequest): Reply {
  if (!parts.maySave(request.callerAddress)) return TOO_MANY;
  const refused = ownerCheck(parts, request);
  if (refused !== undefined) return refused;
  const moment = readMoment(request.body);
  if (!moment.isOk) return { status: 400, body: { error: moment.error } };
  if (isFull(parts, moment.value, 0)) return FULL;
  const number = addVersion(parts.database, idOf(request), moment.value, new Date().toISOString());
  return { status: 201, body: { number } };
}

// The project others can see, and its versions newest first, without their save files.
function versions(parts: PlanetParts, request: RouteRequest): Reply {
  const project = findVisibleSummary(parts.database, idOf(request));
  if (project === undefined) return NOT_FOUND;
  return { status: 200, body: { project, versions: listVersions(parts.database, project.id) } };
}

function oneVersion(parts: PlanetParts, request: RouteRequest): Reply {
  const number = versionOf(request);
  const project = findVisibleSummary(parts.database, idOf(request));
  if (number === undefined || project === undefined) return NOT_FOUND;
  const found = findVersion(parts.database, project.id, number);
  if (found === undefined) return NOT_FOUND;
  const file = Buffer.from(found.file).toString('base64');
  return { status: 200, body: { ...found.version, file } };
}

/** The routes for a project's history: save a new version, list them, and open one. */
export function makeVersionRoutes(parts: PlanetParts): Routes {
  return {
    'POST /planet/save': (request) => Promise.resolve(save(parts, request)),
    'GET /planet/versions': (request) => Promise.resolve(versions(parts, request)),
    'GET /planet/version': (request) => Promise.resolve(oneVersion(parts, request)),
  };
}
