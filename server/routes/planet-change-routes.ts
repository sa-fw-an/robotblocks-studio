import { callerGroup } from '../caller-group.ts';
import { NOT_FOUND, TOO_MANY } from '../json.ts';
import type { Reply } from '../json.ts';
import type { RouteRequest, Routes } from '../routes.ts';
import { readEntry, readKey } from './planet-input.ts';
import { hashReporter, hashText, isSameSecret } from './planet-keys.ts';
import { DONE, FULL, WRONG_KEY, idOf, isFull, ownerCheck } from './planet-parts.ts';
import type { PlanetParts } from './planet-parts.ts';
import { addReport, setHidden } from './planet-reports.ts';
import { deleteProject, isVisibleProject, projectBytes, updateProject } from './planet-store.ts';

// A project leaves the list once this many different people report it, until an admin shows it again.
const HIDE_AFTER_REPORTS = 3;

function update(parts: PlanetParts, request: RouteRequest): Reply {
  const refused = ownerCheck(parts, request);
  if (refused !== undefined) return refused;
  const entry = readEntry(request.body);
  if (!entry.isOk) return { status: 400, body: { error: entry.error } };
  if (isFull(parts, entry.value, projectBytes(parts.database, idOf(request)))) return FULL;
  updateProject(parts.database, idOf(request), entry.value, new Date().toISOString());
  return DONE;
}

function remove(parts: PlanetParts, request: RouteRequest): Reply {
  const refused = ownerCheck(parts, request);
  if (refused !== undefined) return refused;
  deleteProject(parts.database, idOf(request));
  return DONE;
}

// Each caller counts once per project, so one person can't hide a project alone. One IPv6 network is one caller.
function report(parts: PlanetParts, request: RouteRequest): Reply {
  if (!parts.mayReport(request.callerAddress)) return TOO_MANY;
  const id = idOf(request);
  if (!isVisibleProject(parts.database, id)) return NOT_FOUND;
  const reporterHash = hashReporter(callerGroup(request.callerAddress), parts.reportSecret);
  const reports = addReport(parts.database, id, reporterHash);
  if (reports >= HIDE_AFTER_REPORTS) setHidden(parts.database, id, true);
  return DONE;
}

// With no ADMIN_KEY set, nobody is the admin.
function setHiddenAsAdmin(parts: PlanetParts, request: RouteRequest, isHidden: boolean): Reply {
  const adminKey = readKey(request.body, 'adminKey');
  if (parts.adminKey === '' || adminKey === undefined) return WRONG_KEY;
  if (!isSameSecret(adminKey, hashText(parts.adminKey))) return WRONG_KEY;
  return setHidden(parts.database, idOf(request), isHidden) ? DONE : NOT_FOUND;
}

/** The routes that change a shared project: the owner's update and delete, anyone's report, and the admin's hide and unhide. */
export function makeChangeRoutes(parts: PlanetParts): Routes {
  return {
    'POST /planet/update': (request) => Promise.resolve(update(parts, request)),
    'POST /planet/delete': (request) => Promise.resolve(remove(parts, request)),
    'POST /planet/report': (request) => Promise.resolve(report(parts, request)),
    'POST /planet/hide': (request) => Promise.resolve(setHiddenAsAdmin(parts, request, true)),
    'POST /planet/unhide': (request) => Promise.resolve(setHiddenAsAdmin(parts, request, false)),
  };
}
