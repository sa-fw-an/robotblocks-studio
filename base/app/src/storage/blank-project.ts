import type { Kernel } from '@rbs/kernel';
import { isUntouchedProject } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import type { Program } from '@rbs/program';
import { hasToolWork } from '../tools/tool-work';
import type { Database } from './database';
import * as store from './project-store';
import { readStoredProject } from './stored-projects';

/** True when nothing the user made is in a project yet: no title, no files, no tool's work, and no blocks but its untouched first ones. */
export function isBlankProject(project: Project): boolean {
  if (project.title !== '' || project.assets.length > 0 || hasToolWork(project)) return false;
  return project.stacks.length === 0 || isUntouchedProject(project);
}

/** True when the project open now is blank. A change just made is in the undo history a moment before its time is written, so that counts too. */
export function isOpenProjectBlank(program: Pick<Program, 'read' | 'canUndo'>): boolean {
  const project = program.read();
  const hasNewChange = project.stacks.length > 0 && program.canUndo();
  return isBlankProject(project) && !hasNewChange;
}

/** True unless another tab has saved something into this project since it opened here. */
export async function isStoredCopyBlank(database: Database, id: string): Promise<boolean> {
  if ((await store.readProjectText(database, id)) === undefined) return true;
  const stored = await readStoredProject(database, id);
  return stored !== undefined && isBlankProject(stored);
}

type ForgetParts = { database: Database; messages: Pick<Kernel['messages'], 'send'> };

/** Deletes a blank project the user just left for another one, so My Projects doesn't fill with empty ones. */
export async function forgetLeftBlankProject(
  parts: ForgetParts,
  left: Project,
  openId: string,
): Promise<void> {
  if (left.id === openId) return;
  // The project open at the very start is not stored yet, so there is nothing to forget.
  if ((await store.readProjectText(parts.database, left.id)) === undefined) return;
  if (!(await isStoredCopyBlank(parts.database, left.id))) return;
  await store.deleteProject(parts.database, left.id);
  parts.messages.send('app.projectDeleted', { id: left.id });
}
