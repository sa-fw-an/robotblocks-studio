import { signOut } from '../account-calls';
import type { Session } from '../account-calls';
import { bringOwnProjects, readSession } from '../own-projects';
import type { PlanetState, WaitingTask } from '../planet-state';
import type { TaskParts } from './task-parts';

/** Keeps a new session in this browser. */
export function keepSession(planet: PlanetState, { username, token }: Session): void {
  planet.remember((memory) => ({ ...memory, account: { username, token } }));
}

/** After signing in: makes the projects this browser has keys for the account's, brings in the rest of the account's
 * projects, then carries on with what the person was doing. */
export async function carryOnTask(parts: TaskParts, then: WaitingTask): Promise<string> {
  const brought = await bringOwnProjects(parts);
  if (brought.isOk && brought.value > 0) {
    const values = { count: String(brought.value) };
    parts.api.notify('done.claimed', { kind: 'success', values });
  }
  return then === null ? 'done.signedIn' : then();
}

/** Signs out here. The server ends the session too, or it runs out by itself when the server can't be reached. */
export async function signOutTask({ server, planet }: TaskParts): Promise<string> {
  const session = readSession(planet);
  if (session !== undefined) await signOut(server, session.token);
  planet.remember((memory) => ({ ...memory, account: null }));
  return 'done.signedOut';
}
