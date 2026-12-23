import type { Project } from '@rbs/plugin-api';
import type { SavePointsRestoreService } from '../../save-points/services';
import { hasDraftToSend } from '../draft-sync';
import { MOST_WAITING_VERSIONS } from '../offline-drafts';
import { changeMine, isWaiting } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { readSession } from '../own-projects';
import { NO_ANSWER, SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import { saveVersion } from '../project-calls';
import { saveToText, textToSave } from '../save-text';
import { fetchSaveAt } from '../version-calls';
import { syncAndTell } from '../watch-online';
import type { Moment } from './moments';
import { idOf } from './moments';
import { openAndWatch, openSaveFile, trackIfMine, withOwned } from './task-parts';
import type { TaskParts } from './task-parts';

// Offline, the version waits as a draft, and goes to Planet when the browser is back online.
async function saveLater(
  parts: TaskParts,
  target: MyProject,
  { project, message, save }: { project: Project; message: string; save: string },
) {
  const drafts = await parts.planet.openDrafts();
  const id = crypto.randomUUID();
  const created = new Date().toISOString();
  const draft = { kind: 'version' as const, id, repoName: target.repoName, created, message, save };
  const isKept = await drafts.add(draft);
  if (!isKept) return 'problems.tooManyWaiting';
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, here: id })),
  );
  parts.planet.markSaved(project);
  return 'done.momentWaiting';
}

// Older drafts go first, so the newest version on Planet is always the newest work. True when one is still here.
async function isBehindDrafts({ api, planet }: TaskParts, { repoName }: MyProject) {
  if (!(await hasDraftToSend(planet, repoName))) return false;
  await syncAndTell(api);
  return hasDraftToSend(planet, repoName);
}

/** Save this moment: sends the open project as a new version of the project of mine that tracks it.
 * Offline, or while the project itself or an older moment waits to go, it waits as a draft. */
export async function saveMomentTask(parts: TaskParts, message: string, target: MyProject) {
  const project = parts.api.program.read();
  const save = saveToText(await parts.api.files.saveFile());
  const moment = { project, message: message.trim(), save };
  const later = () => saveLater(parts, target, moment);
  if (isWaiting(target) || !navigator.onLine) return later();
  return withOwned(parts, target, async (owned) => {
    if (await isBehindDrafts(parts, target)) {
      return readSession(parts.planet) === undefined ? SIGN_IN : later();
    }
    const answer = await saveVersion(parts.server, owned, moment);
    if (!answer.isOk && answer.problem === NO_ANSWER) return later();
    if (!answer.isOk) return answer.problem;
    parts.planet.sharedBlocks.forget(target.repoName);
    parts.planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, here: null })),
    );
    parts.planet.markSaved(project);
    return 'done.momentSaved';
  });
}

/** How many more versions of a project may wait offline. */
export function roomLeft(waiting: number): number {
  return Math.max(0, MOST_WAITING_VERSIONS - waiting);
}

/** A moment's save text: a draft has it with it; a version's is fetched from Planet. */
export async function saveOf(
  parts: TaskParts,
  target: MyProject,
  moment: Moment,
): Promise<Answer<string>> {
  if (moment.kind === 'draft') return { isOk: true, value: moment.draft.save };
  return fetchSaveAt(parts.server, { repoName: target.repoName, sha: moment.version.sha });
}

/** Opens one moment the way Open a file… does: the app asks whether to replace or merge. Replaced, the
 * project here is at that moment. */
export async function openMomentTask(parts: TaskParts, target: MyProject, moment: Moment) {
  const save = await saveOf(parts, target, moment);
  if (!save.isOk) return save.problem;
  const { problem, isReplaced } = await openAndWatch(parts.api, () =>
    openSaveFile(parts.api, textToSave(save.value), target.title),
  );
  if (isReplaced) trackIfMine(parts, target.repoName, idOf(moment));
  return problem ?? 'done.opened';
}

// Puts save text in place of the open project in one edit step, so Undo brings the work back.
async function restore(parts: TaskParts, save: Answer<string>): Promise<string | undefined> {
  const restorer = parts.api.services.find<SavePointsRestoreService>('save-points.restore');
  if (restorer === undefined) return 'problems.noGoingBack';
  if (!save.isOk) return save.problem;
  const saveFile = textToSave(save.value);
  if (saveFile === undefined) return 'problems.notOurs';
  const problem = await restorer.restore(saveFile);
  return problem === undefined ? undefined : 'problems.badVersion';
}

/** Go back to this version: puts a moment in place of the open project, and notes the project is there. */
export async function goBackTask(parts: TaskParts, target: MyProject, moment: Moment) {
  const problem = await restore(parts, await saveOf(parts, target, moment));
  if (problem !== undefined) return problem;
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, here: idOf(moment) })),
  );
  parts.planet.markSaved(parts.api.program.read());
  return 'done.wentBack';
}

/** Undo my changes: puts back the moment the project is at, dropping the changes made since. */
export async function clearChangesTask(parts: TaskParts, target: MyProject, here: Moment) {
  const problem = await restore(parts, await saveOf(parts, target, here));
  if (problem !== undefined) return problem;
  parts.planet.markSaved(parts.api.program.read());
  return 'done.cleared';
}
