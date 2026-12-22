import type { PluginApi } from '@rbs/plugin-api';
import { fetchZip, reportProject } from '../explore-calls';
import { addMine, newMine } from '../planet-memory';
import { fetchSave, remixProject } from '../project-calls';
import type { SharedProject } from '../read-projects';
import { remixedToSave } from '../save-text';
import { openFetched, openSaveFile } from './task-parts';
import type { TaskParts } from './task-parts';

/** A project on Planet named by its repo and title, which is all opening and reporting need. */
export type NamedProject = Pick<SharedProject, 'repoName' | 'title'>;

/** Opens a project's newest version, just to look at it: it is not tracked. */
export async function openTask({ api, server }: TaskParts, project: NamedProject) {
  const problem = await openFetched(api, await fetchSave(server, project.repoName), project.title);
  return problem ?? 'done.opened';
}

// Replace puts the new project into the open one, which keeps its id, and Merge only adds to it. The app asks
// keepers just before Replace, but not when there are no blocks to keep: then it always replaces.
function watchForReplace(api: PluginApi) {
  let isReplaced = api.program.read().stacks.length === 0;
  const stop = api.files.beforeReplace(() => {
    isReplaced = true;
    return Promise.resolve();
  });
  return {
    wasReplaced: () => isReplaced,
    stop,
  };
}

/** Remix: makes a copy of a project on Planet that is mine, opens it, and tracks it with credit to the
 * original. With `withHistory`, the copy keeps every saved version of the original. */
export async function remixTask(parts: TaskParts, project: NamedProject, withHistory: boolean) {
  const { api, server, planet } = parts;
  const source = { repoName: project.repoName, maker: '', withHistory };
  const answer = await remixProject(server, source);
  if (!answer.isOk) return answer.problem;
  const watch = watchForReplace(api);
  const problem = await openSaveFile(api, remixedToSave(answer.value.save), project.title);
  watch.stop();
  // The copy is mine either way, so its owner key is kept even when nothing opened, or it merged.
  const tracks = problem === undefined && watch.wasReplaced() ? api.program.read().id : null;
  const made = { ...answer.value, title: project.title };
  const credit = { repoName: project.repoName, title: project.title };
  planet.remember((memory) => addMine(memory, newMine(made, tracks, credit)));
  if (tracks !== null) planet.markSaved(api.program.read());
  if (problem !== undefined) return problem;
  return tracks === null ? 'done.remixKept' : 'done.remixOpened';
}

/** Reports a project as unkind or unsafe, with the reason given, and remembers it here. */
export async function reportTask(parts: TaskParts, project: NamedProject, reason: string) {
  const report = { repoName: project.repoName, description: reason.trim() };
  const answer = await reportProject(parts.server, report);
  if (!answer.isOk) return answer.problem;
  parts.planet.remember((memory) => ({
    ...memory,
    reported: [...memory.reported, project.repoName],
  }));
  return 'done.reported';
}

// A link to the file's bytes, pressed once, is how a page saves a file without asking where.
function saveDownload(zip: Blob, fileName: string): void {
  const address = URL.createObjectURL(zip);
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(address);
}

/** Downloads a project's repo as a zip file, with every saved version in it. */
export async function downloadTask({ server }: TaskParts, project: NamedProject) {
  const answer = await fetchZip(server, project.repoName);
  if (!answer.isOk) return answer.problem;
  saveDownload(answer.value, `${project.repoName}.zip`);
  return 'done.downloaded';
}
