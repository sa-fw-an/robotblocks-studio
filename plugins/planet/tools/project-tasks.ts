import { addMine, changeMine, newMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { NO_ANSWER } from '../planet-request';
import { hideProject, makeProject, showProject } from '../project-calls';
import type { NewProject, Owned } from '../project-calls';
import { saveToText } from '../save-text';
import type { TaskParts } from './task-parts';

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

/** The owner key and repo of a project of mine, or undefined while it waits to be made. */
export function ownedOf(mine: MyProject): Owned | undefined {
  return mine.ownerKey === null ? undefined : { repoName: mine.repoName, ownerKey: mine.ownerKey };
}

async function newProjectOf(parts: TaskParts, form: ProjectForm): Promise<NewProject> {
  const save = saveToText(await parts.api.files.saveFile());
  const title = form.title.trim();
  return { ...form, title, repoName: repoNameFor(title), maker: '', save };
}

// Offline, the project waits under a waiting name, and is made on Planet when the browser is back online.
async function trackLater(parts: TaskParts, project: NewProject): Promise<string> {
  const id = crypto.randomUUID();
  const repoName = `waiting-${id}`;
  const drafts = await parts.planet.openDrafts();
  await drafts.add({ kind: 'make', id, repoName, created: new Date().toISOString(), project });
  const tracks = parts.api.program.read();
  const waiting = newMine({ repoName, title: project.title, ownerKey: null }, tracks.id);
  parts.planet.remember((memory) => addMine(memory, waiting));
  parts.planet.markSaved(tracks);
  return 'done.trackWaiting';
}

/** Track my project: makes a repo on Planet for the open project, hidden from others, as its first
 * version. Offline, it waits and is made later. */
export async function trackTask(parts: TaskParts, form: ProjectForm) {
  const project = await newProjectOf(parts, form);
  if (!navigator.onLine) return trackLater(parts, project);
  const answer = await makeProject(parts.server, project);
  if (!answer.isOk && answer.problem === NO_ANSWER) return trackLater(parts, project);
  if (!answer.isOk) return answer.problem;
  const tracks = parts.api.program.read();
  const made = { ...answer.value, title: project.title };
  parts.planet.remember((memory) => addMine(memory, newMine(made, tracks.id)));
  parts.planet.markSaved(tracks);
  return 'done.tracked';
}

/** Share on Planet: shows a project of mine to everyone, with the words and picture they see. */
export async function shareTask(parts: TaskParts, form: ProjectForm, target: MyProject) {
  const owned = ownedOf(target);
  if (owned === undefined) return 'problems.stillWaiting';
  const answer = await showProject(parts.server, owned, { ...form, title: form.title.trim() });
  if (!answer.isOk) return answer.problem;
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({
      ...mine,
      title: form.title.trim(),
      isShown: true,
    })),
  );
  return 'done.shared';
}

/** Hides a project of mine from Planet, so only this browser finds it. Sharing it again shows it. */
export async function hideTask(parts: TaskParts, target: MyProject) {
  const owned = ownedOf(target);
  if (owned === undefined) return 'problems.stillWaiting';
  const answer = await hideProject(parts.server, owned);
  if (!answer.isOk) return answer.problem;
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, isShown: false })),
  );
  return 'done.hidden';
}
