import type { ServerCheckService } from '../server-check/services';
import type { Session } from './account-calls';
import type { Draft, DraftStorage } from './offline-drafts';
import { forgetSession, readSession } from './own-projects';
import { makeProject, saveVersion } from './project-calls';
import { changeMine } from './planet-memory';
import { NO_ANSWER, SIGN_IN, isRefusedForGood } from './planet-request';
import type { PlanetState } from './planet-state';

/** What sending drafts needs: the server, Planet's state, and the drafts kept offline. */
export type SyncParts = { server: ServerCheckService; planet: PlanetState; drafts: DraftStorage };

/** How many drafts went, and the text key of why the server refused one for good, if it did. */
type Synced = { sent: number; refusal?: string };

type SignedInParts = SyncParts & { session: Session };

// One tab at a time sends or removes drafts; this keeps two parts of one tab from doing so at once too.
const syncing = new WeakSet<PlanetState>();

// The ids of drafts the server refused for good. Each stays kept, but goes again only after the page loads again, and
// the versions saved after it don't wait for it.
const refused = new Set<string>();

// Why a draft of another account waits: until that person signs in.
const NOT_MINE = 'notMine';

// A waiting project becomes a real repo of the account: its drafts and its memory move to the repo's name.
async function sendMake(parts: SignedInParts, draft: Extract<Draft, { kind: 'make' }>) {
  const { username, token } = parts.session;
  if (draft.username !== undefined && draft.username !== username) return NOT_MINE;
  const answer = await makeProject(
    parts.server,
    { project: draft.project, sendId: draft.id },
    token,
  );
  if (!answer.isOk) return answer.problem;
  const repoName = answer.value;
  await parts.drafts.rename(draft.repoName, repoName);
  await parts.drafts.remove(draft.id);
  parts.planet.renamePicked(draft.repoName, repoName);
  parts.planet.remember((memory) =>
    changeMine(memory, draft.repoName, (mine) => ({ ...mine, repoName, account: username })),
  );
  return undefined;
}

async function sendVersion(parts: SignedInParts, draft: Extract<Draft, { kind: 'version' }>) {
  const mine = parts.planet.readMemory().mine.find((each) => each.repoName === draft.repoName);
  if (mine?.account !== parts.session.username) return NOT_MINE;
  const owned = { repoName: mine.repoName, token: parts.session.token };
  const answer = await saveVersion(parts.server, owned, draft);
  if (!answer.isOk) return answer.problem;
  parts.planet.sentDrafts.set(draft.id, answer.value);
  await parts.drafts.remove(draft.id);
  parts.planet.sharedBlocks.forget(draft.repoName);
  // The project was at this draft; now it is at the version made from it.
  parts.planet.remember((memory) =>
    changeMine(memory, draft.repoName, (each) =>
      each.here === draft.id ? { ...each, here: answer.value } : each,
    ),
  );
  return undefined;
}

// Oldest first, so versions go in the order they were saved. When one fails, the rest of its project wait.
async function sendAll(parts: SignedInParts): Promise<Synced> {
  const stuck = new Set<string>();
  const synced: Synced = { sent: 0 };
  // Read again each time: making a project renames its drafts, and a new one may come in meanwhile.
  const findNext = async () => {
    const drafts = await parts.drafts.list();
    return drafts.find((draft) => !stuck.has(draft.repoName) && !refused.has(draft.id));
  };
  let draft = await findNext();
  while (draft !== undefined) {
    const problem = await (draft.kind === 'make'
      ? sendMake(parts, draft)
      : sendVersion(parts, draft));
    if (problem === undefined) synced.sent += 1;
    else if (isRefusedForGood(problem)) {
      refused.add(draft.id);
      synced.refusal ??= problem;
    } else stuck.add(draft.repoName);
    // Drafts go on their own, so an ended session is only noted here, and Planet asks to sign in when it is needed.
    if (problem === SIGN_IN) forgetSession(parts.planet, parts.session);
    // The other drafts would fail the same way.
    if (problem === SIGN_IN || problem === NO_ANSWER) break;
    draft = await findNext();
  }
  return synced;
}

/** Does work with the drafts while nobody sends them, in this tab or another. Gives back undefined, doing nothing, when
 * they are being sent now. */
export async function whenNotSending<Result>(
  planet: PlanetState,
  work: () => Promise<Result>,
): Promise<Result | undefined> {
  if (syncing.has(planet)) return undefined;
  syncing.add(planet);
  try {
    // Browsers have no locks on a page served over plain http.
    if (!('locks' in navigator)) return await work();
    const name = `robotblocks-planet-sync:${new URL('./', location.href).pathname}`;
    return await navigator.locks.request(name, { ifAvailable: true }, (lock) =>
      lock === null ? undefined : work(),
    );
  } finally {
    syncing.delete(planet);
  }
}

/** Sends every draft saved offline to the signed-in account on Planet, oldest first. Signed out, they wait. */
export async function syncDrafts(parts: SyncParts): Promise<Synced> {
  const session = readSession(parts.planet);
  if (session === undefined) return { sent: 0 };
  // Every open tab hears that the browser is back online, and all have the same drafts, so one at a time sends them.
  const synced = await whenNotSending(parts.planet, () => sendAll({ ...parts, session }));
  return synced ?? { sent: 0 };
}

/** True while a draft of this project has yet to go, so a newer version must wait behind it. */
export async function hasDraftToSend(planet: PlanetState, repoName: string): Promise<boolean> {
  const drafts = await listDrafts(planet);
  return drafts.some((draft) => draft.repoName === repoName && !refused.has(draft.id));
}

/** The drafts kept here. A browser that can't open their database, like in a private window, has none. */
export async function listDrafts(planet: PlanetState): Promise<Draft[]> {
  try {
    return await (await planet.openDrafts()).list();
  } catch {
    return [];
  }
}
