import type { ServerCheckService } from '../server-check/services';
import { claimProject, listOwnProjects } from './account-calls';
import type { Session } from './account-calls';
import { changeMine, newMine } from './planet-memory';
import type { Credit, MyProject, PlanetMemory } from './planet-memory';
import { SIGN_IN } from './planet-request';
import type { Answer } from './planet-request';
import type { PlanetState } from './planet-state';
import type { OwnProject } from './read-projects';

type AccountParts = { server: ServerCheckService; planet: PlanetState };

/** The session kept here, or undefined when nobody is signed in or the session ended. */
export function readSession(planet: PlanetState): Session | undefined {
  const { account } = planet.readMemory();
  if (account === null || account.token === null) return undefined;
  return { username: account.username, token: account.token };
}

/** The session's token, sent along with each read, since a project not shared opens only for its maker. */
export function readToken(planet: PlanetState): string | undefined {
  return readSession(planet)?.token;
}

/** Forgets a session the server ended, unless a newer one took its place. The username stays, to sign in again. */
export function forgetSession(planet: PlanetState, ended: Session): void {
  if (readSession(planet)?.token !== ended.token) return;
  planet.remember((memory) => ({
    ...memory,
    account: { username: ended.username, token: null },
  }));
}

// Claims each project this browser has an owner key for. A key that failed is kept for the next time.
async function claimWithKeys(parts: AccountParts, { username, token }: Session): Promise<number> {
  let claimed = 0;
  for (const { repoName, ownerKey } of parts.planet.readMemory().mine) {
    if (ownerKey === null) continue;
    const answer = await claimProject(parts.server, { repoName, key: ownerKey }, token);
    if (!answer.isOk) continue;
    claimed += 1;
    parts.planet.remember((memory) =>
      changeMine(memory, repoName, (mine) => ({ ...mine, account: username, ownerKey: null })),
    );
  }
  return claimed;
}

// The title kept here still names a source that is not shared any more, which the server doesn't name.
function creditOf(own: OwnProject, kept: MyProject | undefined): Credit | null {
  if (own.remixedFrom === '') return null;
  if (kept?.remixedFrom?.repoName === own.remixedFrom) return kept.remixedFrom;
  return { repoName: own.remixedFrom, title: own.remixedTitle || own.remixedFrom };
}

function withOwn(own: OwnProject, kept: MyProject | undefined, username: string): MyProject {
  const { repoName, title, isShown, offers } = own;
  const remixedFrom = creditOf(own, kept);
  const before = kept ?? newMine({ repoName, title, account: username }, null);
  return { ...before, title, isShown, offers, remixedFrom, account: username, ownerKey: null };
}

// Memory with an account's projects as the server lists them. One of `listedBefore` that it no longer has is gone.
function mergeOwn(
  memory: PlanetMemory,
  username: string,
  server: { own: readonly OwnProject[]; listedBefore: readonly string[] },
): PlanetMemory {
  const byName = new Map(server.own.map((own) => [own.repoName, own]));
  const kept: MyProject[] = [];
  for (const mine of memory.mine) {
    const own = byName.get(mine.repoName);
    const isGone = mine.account === username && server.listedBefore.includes(mine.repoName);
    if (own !== undefined) kept.push(withOwn(own, mine, username));
    else if (!isGone) kept.push(mine);
    byName.delete(mine.repoName);
  }
  const added = [...byName.values()].map((own) => withOwn(own, undefined, username));
  return { ...memory, mine: [...kept, ...added] };
}

/** Claims the projects this browser has keys for, then brings in every project of the account. Gives back how many
 * were claimed. */
export async function bringOwnProjects(parts: AccountParts): Promise<Answer<number>> {
  const session = readSession(parts.planet);
  if (session === undefined) return { isOk: false, problem: SIGN_IN };
  const claimed = await claimWithKeys(parts, session);
  // A project made while the list is on its way is not in it, and must not be taken for a deleted one.
  const listedBefore = parts.planet.readMemory().mine.map((mine) => mine.repoName);
  const answer = await listOwnProjects(parts.server, session.token);
  if (!answer.isOk) {
    if (answer.problem === SIGN_IN) forgetSession(parts.planet, session);
    return answer;
  }
  if (readSession(parts.planet)?.username === session.username) {
    parts.planet.remember((memory) =>
      mergeOwn(memory, session.username, { own: answer.value, listedBefore }),
    );
  }
  return { isOk: true, value: claimed };
}
