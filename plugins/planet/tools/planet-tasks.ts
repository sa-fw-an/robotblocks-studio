import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import { makeEntry, openShared } from '../planet-actions';
import type { PublishForm } from '../planet-actions';
import type { SharedProject } from '../planet-answers';
import { deleteShared, publishShared, reportShared, updateShared } from '../planet-calls';
import type { RemixSource } from '../planet-calls';
import type { MyProject, PlanetMemory } from '../planet-memory';
import type { PlanetState } from '../planet-state';

/** A shared project named by its id and title, which is all opening and reporting need. */
export type NamedProject = Pick<SharedProject, 'id' | 'title'>;

/** What each task needs: the plugin's api, the server-check service that calls the server, and Planet's state. */
export type TaskParts = { api: PluginApi; server: ServerCheckService; planet: PlanetState };

// Each task gives back the text key that says how it went: `done.…` or `problems.…`.

/** Opens a shared project. */
export async function openTask({ api, server }: TaskParts, project: NamedProject) {
  return (await openShared(api, server, project)) ?? 'done.opened';
}

/** Opens a shared project's newest version and remembers it as a remix, so publishing it records where it came from. */
export async function remixTask(parts: TaskParts, project: NamedProject & { versions: number }) {
  const before = parts.api.program.read().id;
  const problem = await openShared(parts.api, parts.server, project);
  if (problem !== undefined) return problem;
  const opened = parts.api.program.read().id;
  // Merge leaves the same project open: it is not a remix.
  if (opened === before) return 'done.opened';
  const remixOf = { project: opened, sharedId: project.id, title: project.title };
  parts.planet.remember((memory) => ({
    ...memory,
    remixOf: { ...remixOf, version: project.versions },
  }));
  return 'done.remixOpened';
}

/** Reports a shared project. */
export async function reportTask({ server }: TaskParts, project: NamedProject) {
  const answer = await reportShared(server, project.id);
  return answer.isOk ? 'done.reported' : answer.problem;
}

// A remix is published as one only from the project it opened as, not from another one opened later.
function remixSource(memory: PlanetMemory, openProjectId: string): RemixSource | null {
  const { remixOf } = memory;
  if (remixOf === null || remixOf.project !== openProjectId) return null;
  return { sharedId: remixOf.sharedId, version: remixOf.version };
}

/** Start tracking: publishes the open project, keeps its owner key in this browser, and links it to this project. */
export async function publishTask({ api, server, planet }: TaskParts, form: PublishForm) {
  const project = api.program.read();
  const entry = await makeEntry(api, form);
  const answer = await publishShared(server, entry, remixSource(planet.readMemory(), project.id));
  if (!answer.isOk) return answer.problem;
  const added: MyProject = { ...answer.value, title: entry.title, project: project.id };
  planet.remember((memory) => ({ ...memory, mine: [added, ...memory.mine] }));
  planet.markSaved(project);
  return 'done.published';
}

/** Puts the open project in place of the newest version of one this browser published, and links them. */
export async function updateTask(parts: TaskParts, form: PublishForm, target: MyProject) {
  const project = parts.api.program.read();
  const entry = await makeEntry(parts.api, form);
  const answer = await updateShared(parts.server, target, entry);
  if (!answer.isOk) return answer.problem;
  const changed = (mine: MyProject) =>
    mine.id === target.id ? { ...mine, title: entry.title, project: project.id } : mine;
  parts.planet.remember((memory) => ({ ...memory, mine: memory.mine.map(changed) }));
  parts.planet.markSaved(project);
  return 'done.updated';
}

/** Deletes one this browser published, and forgets its owner key. */
export async function deleteTask(parts: TaskParts, target: MyProject) {
  const answer = await deleteShared(parts.server, target);
  // A project already gone from Planet is forgotten here too.
  if (!answer.isOk && answer.problem !== 'problems.notFound') return answer.problem;
  const others = (memory: PlanetMemory) => memory.mine.filter((mine) => mine.id !== target.id);
  parts.planet.remember((memory) => ({ ...memory, mine: others(memory) }));
  return 'done.deleted';
}
