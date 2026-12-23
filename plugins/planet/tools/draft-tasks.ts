import { changeMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { TaskParts } from './task-parts';

/** Removes a moment that waits to go to Planet. The open project stays as it is. */
export async function removeDraftTask(parts: TaskParts, target: MyProject, id: string) {
  await (await parts.planet.openDrafts()).remove(id);
  if (target.here === id) {
    // The open project's newest moment was this one, so now its changes are saved nowhere.
    parts.planet.markUnsaved();
    parts.planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, here: null })),
    );
  }
  return 'done.removed';
}

/** Stops tracking a project that waits to be made on Planet, and removes its waiting moments. */
export async function removeWaitingTask(parts: TaskParts, target: MyProject) {
  const drafts = await parts.planet.openDrafts();
  for (const draft of await drafts.list()) {
    if (draft.repoName === target.repoName) await drafts.remove(draft.id);
  }
  parts.planet.remember((memory) => ({
    ...memory,
    mine: memory.mine.filter((mine) => mine.repoName !== target.repoName),
  }));
  return 'done.removed';
}
