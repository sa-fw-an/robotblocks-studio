import { isUntouchedProject } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { isOpenProjectBlank, isStoredCopyBlank } from './blank-project';
import { unlessDiskFull } from './disk-full';
import { openAsNewEntry } from './open-text';
import type { Running } from './open-text';
import { newProjectId } from './project-files';
import * as store from './project-store';

/** The small stack a new project starts with, as plain project data. */
export type FirstBlocks = Pick<Project, 'stacks' | 'blocks'>;

// Asked when the first project is made, never on first load. Missing over plain http.
function askToKeepStorageSafe(): void {
  if ('storage' in navigator) void navigator.storage.persist();
}

function newProjectText(running: Running, id: string, now: string): string {
  const project = makeEmptyProject({ id, title: '', now, appVersion: running.appVersion });
  return JSON.stringify({ ...project, ...running.firstBlocks?.() });
}

/** Makes a new project with its first blocks, and opens it as its own entry. */
export async function makeNewProject(running: Running): Promise<void> {
  if ((await store.listProjects(running.database)).length === 0) askToKeepStorageSafe();
  const text = newProjectText(running, newProjectId(), new Date().toISOString());
  await openAsNewEntry(running, text, new Map());
}

// The open project keeps its id, so My Projects doesn't fill with projects nobody changed.
async function startOpenProjectAgain(running: Running): Promise<void> {
  const { id } = running.program.read();
  running.program.open(newProjectText(running, id, new Date().toISOString()));
  await unlessDiskFull(running.autosave.saveAll());
}

async function canStartAgain({ program, database }: Running): Promise<boolean> {
  return isOpenProjectBlank(program) && (await isStoredCopyBlank(database, program.read().id));
}

/** New: a blank project open now becomes the new project. Any other one stays stored, and a new one is made. */
export async function newProject(running: Running): Promise<void> {
  if (await canStartAgain(running)) await startOpenProjectAgain(running);
  else await makeNewProject(running);
}

/** Gives an untouched open project the first blocks for the plugins that are on now. Any other project stays as it is. */
export async function giveFirstBlocks(running: Running): Promise<void> {
  const isUntouched = isUntouchedProject(running.program.read());
  if (isUntouched && (await canStartAgain(running))) await startOpenProjectAgain(running);
}
