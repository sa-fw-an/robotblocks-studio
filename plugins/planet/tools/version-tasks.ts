import type { Project } from '@rbs/plugin-api';
import type { SavePointsRestoreService } from '../../save-points/services';
import { hasDraftToSend } from '../draft-sync';
import { placeNow } from '../follow-undo';
import { MOST_WAITING_VERSIONS } from '../offline-drafts';
import { changeMine, findIfOpen, isWaiting } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { readSession, readToken } from '../own-projects';
import { NO_ANSWER, SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import type { PlanetState } from '../planet-state';
import { saveVersion } from '../project-calls';
import type { Owned } from '../project-calls';
import { saveToText, textToSave } from '../save-text';
import { closeOffer, fetchSaveAt } from '../version-calls';
import { syncAndTell } from '../watch-online';
import type { Moment } from './moments';
import { idOf } from './moments';
import { openAndWatch, openSaveFile, readProblem, trackIfMine, withOwned } from './task-parts';
import type { TaskParts } from './task-parts';

// Saving or going back works on the open project, so it stops when that is not the one asked about.
const OTHER_OPEN = 'problems.otherOpen';

/** A moment as it was when Save was pressed. */
type MomentToSave = { project: Project; id: string; message: string; save: string };

// Offline, the version waits as a draft, and goes to Planet when the browser is back online.
async function saveLater(
  parts: TaskParts,
  target: MyProject,
  { project, ...moment }: MomentToSave,
) {
  const drafts = await parts.planet.openDrafts();
  const created = new Date().toISOString();
  const draft = { ...moment, kind: 'version' as const, repoName: target.repoName, created };
  const isKept = await drafts.add(draft);
  if (!isKept) return 'problems.tooManyWaiting';
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, here: moment.id })),
  );
  parts.planet.places.noteSaved(project, moment.id);
  parts.planet.markSaved(project);
  return 'done.momentWaiting';
}

// Older drafts go first, so the newest version on Planet is always the newest work. True when one is still here.
async function isBehindDrafts({ api, planet }: TaskParts, { repoName }: MyProject) {
  if (!(await hasDraftToSend(planet, repoName))) return false;
  await syncAndTell(api);
  return hasDraftToSend(planet, repoName);
}

// The moment just saved has the changes of the offer that was opened, so that one no longer waits.
async function closeTaken(parts: TaskParts, owned: Owned, number: number) {
  const answer = await closeOffer(parts.server, owned, number);
  if (!answer.isOk && answer.problem === NO_ANSWER) return;
  parts.planet.remember((memory) =>
    changeMine(memory, owned.repoName, (mine) => ({ ...mine, taking: null })),
  );
}

async function sendMoment(parts: TaskParts, moment: MomentToSave, asked: MyProject) {
  const { project } = moment;
  const target = findIfOpen(parts.planet.readMemory(), asked, project.id);
  if (target === undefined) return OTHER_OPEN;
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
      changeMine(memory, target.repoName, (mine) => ({ ...mine, here: answer.value })),
    );
    parts.planet.places.noteSaved(project, answer.value);
    parts.planet.markSaved(project);
    if (target.taking !== null) await closeTaken(parts, owned, target.taking);
    return 'done.momentSaved';
  });
}

// The last save each Planet started, so the next one waits for it: a quick save must not overtake a slow one.
const lastSaves = new WeakMap<PlanetState, Promise<unknown>>();

/** Save this moment: sends the open project as a new version of the project of mine that tracks it, after the moments
 * saved before it. Offline, or while the project itself or an older moment waits to go, it waits as a draft. */
export function saveMomentTask(parts: TaskParts, message: string, asked: MyProject) {
  const project = parts.api.program.read();
  const saveFile = parts.api.files.saveFile();
  const send = async () => {
    const save = saveToText(await saveFile);
    // The id is kept for a second try when no answer comes, so Planet never saves the moment twice.
    const moment = { project, id: crypto.randomUUID(), message: message.trim(), save };
    return sendMoment(parts, moment, asked);
  };
  const before = lastSaves.get(parts.planet) ?? Promise.resolve();
  const saving = before.then(send, send);
  lastSaves.set(parts.planet, saving);
  return saving;
}

/** How many more versions of a project may wait offline. */
export function roomLeft(waiting: number): number {
  return Math.max(0, MOST_WAITING_VERSIONS - waiting);
}

/** A moment's save text: a draft has it with it; a version's is fetched from Planet once. */
export async function saveOf(
  parts: TaskParts,
  target: MyProject,
  moment: Moment,
): Promise<Answer<string>> {
  if (moment.kind === 'draft') return { isOk: true, value: moment.draft.save };
  const version = { repoName: target.repoName, sha: moment.version.sha };
  return parts.planet.versionSaves.read(`${version.repoName}:${version.sha}`, () =>
    fetchSaveAt(parts.server, version, readToken(parts.planet)),
  );
}

/** Opens one moment the way Open a file… does: the app asks whether to replace or merge. Replaced, the
 * project here is at that moment. */
export async function openMomentTask(parts: TaskParts, target: MyProject, moment: Moment) {
  const save = await saveOf(parts, target, moment);
  if (!save.isOk) return readProblem(parts, target.repoName, save.problem);
  const { problem, isReplaced } = await openAndWatch(parts.api, () =>
    openSaveFile(parts.api, textToSave(save.value), target.title),
  );
  if (isReplaced) trackIfMine(parts, target.repoName, idOf(moment));
  return problem ?? 'done.opened';
}

// Puts a moment in place of `project`, the open one, in one edit step, so Undo brings the work back.
async function restore(
  parts: TaskParts,
  target: MyProject,
  { moment, project }: { moment: Moment; project: Project },
): Promise<string | undefined> {
  const save = await saveOf(parts, target, moment);
  // Fetching takes a while, and another project may be open by now, or this one changed.
  const open = parts.api.program.read();
  if (findIfOpen(parts.planet.readMemory(), target, open.id) === undefined) return OTHER_OPEN;
  if (open !== project) return 'problems.changedMeanwhile';
  const restorer = parts.api.services.find<SavePointsRestoreService>('save-points.restore');
  if (restorer === undefined) return 'problems.noGoingBack';
  if (!save.isOk) return readProblem(parts, target.repoName, save.problem);
  const saveFile = textToSave(save.value);
  if (saveFile === undefined) return 'problems.notOurs';
  // It rejects when the work before it can't be kept, and then nothing changed.
  const problem = await restorer.restore(saveFile).catch(() => 'notKept');
  if (problem === 'notKept') return 'problems.notKept';
  if (problem === 'otherOpen') return OTHER_OPEN;
  return problem === undefined ? undefined : 'problems.badVersion';
}

/** Go back to this version: puts a moment in place of the open project, and notes the project is there. It must still be
 * as `project`, how it was when the person asked. */
export async function goBackTask(
  parts: TaskParts,
  target: MyProject,
  moment: Moment,
  project = parts.api.program.read(),
) {
  // A moment saved just before this one is where the project is now.
  const from = findIfOpen(parts.planet.readMemory(), target, project.id) ?? target;
  const before = { project, here: from.here };
  const problem = await restore(parts, target, { moment, project });
  if (problem !== undefined) return problem;
  const open = parts.api.program.read();
  // A draft may have gone to Planet while the question showed, as a version by now.
  const here = placeNow(parts.planet, idOf(moment));
  parts.planet.places.note(before.project, before.here);
  parts.planet.places.note(open, here);
  parts.planet.remember((memory) => {
    const { repoName } = findIfOpen(memory, target, open.id) ?? target;
    return changeMine(memory, repoName, (mine) => ({ ...mine, here, taking: null }));
  });
  parts.planet.markSaved(open);
  return 'done.wentBack';
}

/** Undo my changes: puts back the moment the project is at, dropping the changes made since. */
export async function clearChangesTask(parts: TaskParts, target: MyProject, here: Moment) {
  const project = parts.api.program.read();
  const problem = await restore(parts, target, { moment: here, project });
  if (problem !== undefined) return problem;
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, taking: null })),
  );
  parts.planet.markSaved(parts.api.program.read());
  return 'done.cleared';
}
