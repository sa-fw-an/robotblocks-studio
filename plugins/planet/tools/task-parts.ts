import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { Session } from '../account-calls';
import { forgetSession, readSession } from '../own-projects';
import { addMine, isWaiting, myProjects } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { NOT_SHARED, SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import type { PlanetState } from '../planet-state';
import type { Owned } from '../project-calls';
import { textToSave } from '../save-text';

/** What each task needs: the plugin's api, the server-check service that finds the server, and Planet's state. */
export type TaskParts = { api: PluginApi; server: ServerCheckService; planet: PlanetState };

// Each task gives back the text key that says how it went: `done.…` or `problems.…`.

/** Runs `use` with the session, or gives back that the person must sign in. A session the server ended is forgotten. */
export async function withSession(
  { planet }: TaskParts,
  use: (session: Session) => Promise<string>,
): Promise<string> {
  const session = readSession(planet);
  if (session === undefined) return SIGN_IN;
  const key = await use(session);
  if (key === SIGN_IN) forgetSession(planet, session);
  return key;
}

/** Runs a change to a project of mine, which must be on Planet and needs the session. */
export async function withOwned(
  parts: TaskParts,
  target: MyProject,
  change: (owned: Owned) => Promise<string>,
): Promise<string> {
  if (isWaiting(target)) return 'problems.stillWaiting';
  return withSession(parts, ({ token }) => change({ repoName: target.repoName, token }));
}

/** What to say when a project could not be read. Signed out, one of mine that is not shared needs its maker to sign in. */
export function readProblem({ planet }: TaskParts, repoName: string, problem: string): string {
  if (problem !== NOT_SHARED || readSession(planet) !== undefined) return problem;
  const isMine = myProjects(planet.readMemory()).some((mine) => mine.repoName === repoName);
  return isMine ? SIGN_IN : problem;
}

/** Opens a save file the way Open a file… does, so it is checked and upgraded. Gives back undefined once
 * it opened, or the text key that says why not. */
export async function openSaveFile(
  api: PluginApi,
  saveFile: Uint8Array | undefined,
  title: string,
): Promise<string | undefined> {
  if (saveFile === undefined) return 'problems.notOurs';
  const isOpened = await api.files.openProject({ bytes: saveFile, title });
  return isOpened ? undefined : 'done.notOpened';
}

/** Opens with `open`, and says whether the project came in place of the open one, not merged into it. */
export async function openAndWatch(api: PluginApi, open: () => Promise<string | undefined>) {
  let isReplaced = false;
  const stop = api.messages.on('app.projectReplaced', () => {
    isReplaced = true;
  });
  const problem = await open();
  stop();
  return { problem, isReplaced };
}

/** After one of my projects replaced the open one, tracks it again, so its next moments can be saved.
 * `here` is the moment it is at, or null for the newest. Anyone else's project is left untracked. */
export function trackIfMine({ api, planet }: TaskParts, repoName: string, here: string | null) {
  const mine = myProjects(planet.readMemory()).find((each) => each.repoName === repoName);
  if (mine === undefined) return;
  const opened = api.program.read();
  planet.remember((memory) => addMine(memory, { ...mine, project: opened.id, here, taking: null }));
  planet.markSaved(opened);
}

/** Opens save text as fetched from Planet. */
export async function openFetched(
  api: PluginApi,
  save: Answer<string>,
  title: string,
): Promise<string | undefined> {
  if (!save.isOk) return save.problem;
  return openSaveFile(api, textToSave(save.value), title);
}
