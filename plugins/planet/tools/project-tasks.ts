import type { Project } from '@rbs/plugin-api';
import { addMine, changeMine, newMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { NO_ANSWER, NOT_FOUND } from '../planet-request';
import {
  changeDetails,
  deleteProject,
  hideProject,
  makeProject,
  showProject,
} from '../project-calls';
import type { Details, NewProject } from '../project-calls';
import { saveToText } from '../save-text';
import { forgetProject } from './draft-tasks';
import { withOwned, withSession } from './task-parts';
import type { TaskParts } from './task-parts';
import { projectPictureName } from './use-picture';

/** What the person typed in Track my project or Share on Planet, and the picture it made. */
export type ProjectForm = {
  title: string;
  description: string;
  tags: string[];
  thumbnail: string | null;
};

// GitHub allows these letters in a repo's name; the server adds an ending when the name is taken.
const MOST_NAME_CHARS = 80;

/** A repo's name from a project's title: letters, numbers, dots, dashes and underscores. */
export function repoNameFor(title: string): string {
  const name = title
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MOST_NAME_CHARS);
  return name === '' ? 'project' : name;
}

async function newProjectOf(parts: TaskParts, form: ProjectForm): Promise<NewProject> {
  const save = saveToText(await parts.api.files.saveFile());
  const title = form.title.trim();
  return { ...form, title, repoName: repoNameFor(title), save };
}

// One id for every try, so Planet never makes the project twice, and who was signed in when it was tracked.
type ToSend = { project: NewProject; sendId: string; username: string | undefined };

// Offline, the project waits under a waiting name, and is made on Planet when the browser is back online.
async function trackLater(
  parts: TaskParts,
  tracks: Project,
  { project, sendId: id, username }: ToSend,
) {
  const repoName = `waiting-${id}`;
  const drafts = await parts.planet.openDrafts();
  const created = new Date().toISOString();
  await drafts.add({ kind: 'make', id, repoName, created, project, username });
  const waiting = newMine({ repoName, title: project.title, account: null }, tracks.id);
  parts.planet.remember((memory) => addMine(memory, waiting));
  parts.planet.markSaved(tracks);
  return 'done.trackWaiting';
}

/** Track my project: makes a repo on Planet for the open project, hidden from others, as its first
 * version. Offline, it waits and is made later. */
export async function trackTask(parts: TaskParts, form: ProjectForm) {
  // The name typed here is the project's first, so the toolbar and Home show it too.
  if (parts.api.program.read().title === '') await parts.api.actions.rename(form.title.trim());
  const tracks = parts.api.program.read();
  const project = await newProjectOf(parts, form);
  const username = parts.planet.readMemory().account?.username;
  const toSend = { project, sendId: crypto.randomUUID(), username };
  if (!navigator.onLine) return trackLater(parts, tracks, toSend);
  return withSession(parts, async ({ username: maker, token }) => {
    const answer = await makeProject(parts.server, toSend, token);
    if (!answer.isOk && answer.problem === NO_ANSWER) return trackLater(parts, tracks, toSend);
    if (!answer.isOk) return answer.problem;
    const made = { repoName: answer.value, title: project.title, account: maker };
    parts.planet.remember((memory) => addMine(memory, newMine(made, tracks.id)));
    parts.planet.markSaved(tracks);
    return 'done.tracked';
  });
}

/** Share on Planet: shows a project of mine to everyone, with the words and picture they see. */
export async function shareTask(parts: TaskParts, form: ProjectForm, target: MyProject) {
  const title = form.title.trim();
  return withOwned(parts, target, async (owned) => {
    // The details go first, so a description or tags taken out are gone before anyone sees it.
    const changed = await changeDetails(parts.server, owned, { ...form, title });
    if (!changed.isOk) return changed.problem;
    const answer = await showProject(parts.server, owned, form.thumbnail);
    if (!answer.isOk) return answer.problem;
    // Sharing sent a new picture.
    parts.planet.pictures.delete(projectPictureName(target.repoName));
    parts.planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, title, isShown: true })),
    );
    return 'done.shared';
  });
}

/** Hides a project of mine from Planet, so only its maker finds it. Sharing it again shows it. */
export async function hideTask(parts: TaskParts, target: MyProject) {
  return withOwned(parts, target, async (owned) => {
    const answer = await hideProject(parts.server, owned);
    if (!answer.isOk) return answer.problem;
    parts.planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, isShown: false })),
    );
    return 'done.hidden';
  });
}

/** Edit details: changes the title, description and tags others see of a project of mine. */
export async function changeDetailsTask(parts: TaskParts, details: Details, target: MyProject) {
  const title = details.title.trim();
  return withOwned(parts, target, async (owned) => {
    const answer = await changeDetails(parts.server, owned, { ...details, title });
    if (!answer.isOk) return answer.problem;
    parts.planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, title })),
    );
    return 'done.detailsSaved';
  });
}

/** Deletes a project of mine from Planet for good. The project here stays as it is. */
export async function deleteTask(parts: TaskParts, target: MyProject) {
  return withOwned(parts, target, async (owned) => {
    const answer = await deleteProject(parts.server, owned);
    // Not found means it is deleted already, like after an answer that got lost on its way.
    if (!answer.isOk && answer.problem !== NOT_FOUND) return answer.problem;
    await forgetProject(parts, target.repoName);
    return 'done.deleted';
  });
}
