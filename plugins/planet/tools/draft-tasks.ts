import { whenNotSending } from '../draft-sync';
import { changeMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { TaskParts } from './task-parts';

// The save went to Planet while the question was open, or goes there now, so nothing was removed.
const ON_ITS_WAY = 'problems.onItsWay';

async function removeDraft(parts: TaskParts, target: MyProject, id: string): Promise<string> {
  const storage = await parts.planet.openDrafts();
  const drafts = await storage.list();
  const place = drafts.findIndex((draft) => draft.id === id);
  if (place === -1) return ON_ITS_WAY;
  await storage.remove(id);
  parts.planet.places.forgetMoment(id);
  if (target.here !== id) return 'done.removed';
  // The open project was at this moment, so now its changes are saved nowhere, and it is at the one before.
  const before = drafts
    .slice(0, place)
    .findLast((draft) => draft.kind === 'version' && draft.repoName === target.repoName);
  parts.planet.markUnsaved();
  parts.planet.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, here: before?.id ?? null })),
  );
  return 'done.removed';
}

/** Stops tracking a project, and drops its moments that wait to go to Planet. */
export async function forgetProject({ planet }: TaskParts, repoName: string): Promise<void> {
  const storage = await planet.openDrafts();
  for (const draft of await storage.list()) {
    if (draft.repoName === repoName) await storage.remove(draft.id);
  }
  planet.remember((memory) => ({
    ...memory,
    mine: memory.mine.filter((mine) => mine.repoName !== repoName),
  }));
}

async function removeWaiting(parts: TaskParts, { repoName }: MyProject): Promise<string> {
  // Once made on Planet, the project has its new repo's name.
  const isStillWaiting = parts.planet.readMemory().mine.some((mine) => mine.repoName === repoName);
  if (!isStillWaiting) return ON_ITS_WAY;
  await forgetProject(parts, repoName);
  return 'done.removed';
}

/** Removes a moment that waits to go to Planet. The open project stays as it is. */
export async function removeDraftTask(parts: TaskParts, target: MyProject, id: string) {
  const said = await whenNotSending(parts.planet, () => removeDraft(parts, target, id));
  return said ?? ON_ITS_WAY;
}

/** Stops tracking a project that waits to be made on Planet, and removes its waiting moments. */
export async function removeWaitingTask(parts: TaskParts, target: MyProject) {
  const said = await whenNotSending(parts.planet, () => removeWaiting(parts, target));
  return said ?? ON_ITS_WAY;
}
