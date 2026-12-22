import type { Kernel } from '@rbs/kernel';
import type { Project } from '@rbs/plugin-api';
import { hasToolWork } from '../tools/tool-work';
import type { Database } from './database';
import * as store from './project-store';

/** True when nothing is in a project yet: no title, no blocks, no files and no tool's work. */
export function isBlankProject(project: Project): boolean {
  const hasParts = project.stacks.length > 0 || project.assets.length > 0;
  return project.title === '' && !hasParts && !hasToolWork(project);
}

type ForgetParts = { database: Database; messages: Pick<Kernel['messages'], 'send'> };

/** Deletes a blank project the user just left for another one, so My Projects doesn't fill with empty ones. */
export async function forgetLeftBlankProject(
  parts: ForgetParts,
  left: Project,
  openId: string,
): Promise<void> {
  if (left.id === openId || !isBlankProject(left)) return;
  // The project open at the very start is not stored yet, so there is nothing to forget.
  if ((await store.readProjectText(parts.database, left.id)) === undefined) return;
  await store.deleteProject(parts.database, left.id);
  parts.messages.send('app.projectDeleted', { id: left.id });
}
