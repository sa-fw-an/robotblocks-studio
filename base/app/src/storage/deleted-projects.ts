import { isFields } from '@rbs/program';
import type { Database, Write } from './database';
import type { Running } from './open-text';
import { newProjectId } from './project-files';
import { deleteProject, isSummary, summaryOf, withField } from './project-store';
import type { ProjectSummary } from './project-store';

/** How long a deleted project can still be restored. */
export const DAYS_KEPT = 30;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** A deleted project's row, and when it was deleted, as an ISO time. */
export type DeletedProject = { project: ProjectSummary; deletedAt: string };

/** The storage part's actions for deleted projects. */
export type DeletedProjectActions = {
  /** The deleted projects that can still be restored, last deleted first. */
  listDeletedProjects(): Promise<DeletedProject[]>;
  /** Puts a deleted project back in My Projects as it was. */
  restoreProject(id: string): Promise<void>;
  /** Deletes a deleted project for good, and tells the plugins. */
  deleteProjectForever(id: string): Promise<void>;
};

function isDeletedProject(value: unknown): value is DeletedProject {
  return isFields(value) && isSummary(value.project) && typeof value.deletedAt === 'string';
}

async function listDeletedProjects(database: Database): Promise<DeletedProject[]> {
  const rows = await database.readAll('deletedProjects');
  const deleted = rows.flatMap(([, value]) => (isDeletedProject(value) ? [value] : []));
  return deleted.toSorted((first, second) => second.deletedAt.localeCompare(first.deletedAt));
}

/** Moves a project's row out of My Projects. Its blocks, files and view stay stored where they are, so nothing
 * is copied, and deleting works even when the browser's storage is full. */
export async function moveToDeleted(database: Database, id: string): Promise<void> {
  const project = await database.read('projectList', id);
  if (!isSummary(project)) return;
  const deleted: DeletedProject = { project, deletedAt: new Date().toISOString() };
  await database.write([
    { store: 'projectList', key: id, remove: true },
    { store: 'deletedProjects', key: id, value: deleted },
  ]);
}

/** The writes that put a copy of a project in Recently deleted, for when another project takes its place. The copy has
 * an id of its own, so both can be stored. */
export function deletedCopyWrites(projectText: string): Write[] {
  const copyText = withField(projectText, 'id', newProjectId());
  const project = summaryOf(copyText);
  if (project === undefined) throw new Error('A project without an id cannot be stored');
  const deleted: DeletedProject = { project, deletedAt: new Date().toISOString() };
  return [
    { store: 'projects', key: project.id, value: copyText },
    { store: 'deletedProjects', key: project.id, value: deleted },
  ];
}

async function restoreProject(database: Database, id: string): Promise<void> {
  const deleted = await database.read('deletedProjects', id);
  if (!isDeletedProject(deleted)) return;
  await database.write([
    { store: 'projectList', key: id, value: deleted.project },
    { store: 'deletedProjects', key: id, remove: true },
  ]);
}

// Only now do the plugins hear of it, so a restored project still has what they keep for it, like save points.
async function deleteProjectForever(running: Running, id: string): Promise<void> {
  await deleteProject(running.database, id);
  running.messages.send('app.projectDeleted', { id });
}

/** Deletes for good every project deleted more than `DAYS_KEPT` days ago. */
export async function deleteOldDeletedProjects(running: Running, now = Date.now()): Promise<void> {
  const oldest = now - DAYS_KEPT * MILLISECONDS_PER_DAY;
  for (const { project, deletedAt } of await listDeletedProjects(running.database)) {
    if (Date.parse(deletedAt) < oldest) await deleteProjectForever(running, project.id);
  }
}

/** The actions for deleted projects, for the storage part. */
export function makeDeletedProjectActions(running: Running): DeletedProjectActions {
  return {
    listDeletedProjects: () => listDeletedProjects(running.database),
    restoreProject: (id) => restoreProject(running.database, id),
    deleteProjectForever: (id) => deleteProjectForever(running, id),
  };
}
