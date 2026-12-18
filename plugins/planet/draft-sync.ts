import type { ServerCheckService } from '../server-check/services';
import type { Draft, DraftStorage } from './offline-drafts';
import { makeProject, saveVersion } from './project-calls';
import { changeMine } from './planet-memory';
import type { PlanetState } from './planet-state';

/** What sending drafts needs: the server, Planet's state, and the drafts kept offline. */
export type SyncParts = { server: ServerCheckService; planet: PlanetState; drafts: DraftStorage };

// One sync at a time for each start of the plugin: the online event and a finished task may both ask.
const syncing = new WeakSet<PlanetState>();

// A waiting project becomes a real repo: its drafts and its memory move to the repo's name and key.
// Gives back the repo's real name, or undefined when it could not be made.
async function sendMake(parts: SyncParts, draft: Extract<Draft, { kind: 'make' }>) {
  const answer = await makeProject(parts.server, draft.project);
  if (!answer.isOk) return undefined;
  const { repoName, ownerKey } = answer.value;
  await parts.drafts.rename(draft.repoName, repoName);
  await parts.drafts.remove(draft.id);
  parts.planet.remember((memory) =>
    changeMine(memory, draft.repoName, (mine) => ({ ...mine, repoName, ownerKey })),
  );
  return repoName;
}

async function sendVersion(parts: SyncParts, draft: Extract<Draft, { kind: 'version' }>) {
  const mine = parts.planet.readMemory().mine.find((each) => each.repoName === draft.repoName);
  if (mine?.ownerKey === undefined || mine.ownerKey === null) return false;
  const owned = { repoName: mine.repoName, ownerKey: mine.ownerKey };
  const answer = await saveVersion(parts.server, owned, draft);
  if (!answer.isOk) return false;
  await parts.drafts.remove(draft.id);
  // The project was at this draft; now it is the newest version on Planet.
  parts.planet.remember((memory) =>
    changeMine(memory, draft.repoName, (each) =>
      each.here === draft.id ? { ...each, here: null } : each,
    ),
  );
  return true;
}

// Gives back true once the draft went. A made project's waiting name is kept with its new one in `renamed`.
async function sendOne(parts: SyncParts, draft: Draft, renamed: Map<string, string>) {
  if (draft.kind === 'version') return sendVersion(parts, draft);
  const repoName = await sendMake(parts, draft);
  if (repoName === undefined) return false;
  renamed.set(draft.repoName, repoName);
  return true;
}

// Oldest first, so versions go in the order they were saved. When one fails, the rest of its project wait.
async function sendAll(parts: SyncParts): Promise<number> {
  const stuck = new Set<string>();
  // The list was read before a make renamed the drafts after it, so their new names are kept here.
  const renamed = new Map<string, string>();
  let sent = 0;
  for (const listed of await parts.drafts.list()) {
    const draft = { ...listed, repoName: renamed.get(listed.repoName) ?? listed.repoName };
    if (stuck.has(draft.repoName)) continue;
    if (await sendOne(parts, draft, renamed)) sent += 1;
    else stuck.add(draft.repoName);
  }
  return sent;
}

/** Sends every draft saved offline to Planet, oldest first. Gives back how many went. */
export async function syncDrafts(parts: SyncParts): Promise<number> {
  if (syncing.has(parts.planet)) return 0;
  syncing.add(parts.planet);
  try {
    return await sendAll(parts);
  } finally {
    syncing.delete(parts.planet);
  }
}
