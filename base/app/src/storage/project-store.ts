import type { ProjectAsset } from '@rbs/plugin-api';
import { isFields } from '@rbs/program';
import type { Fields } from '@rbs/program';
import type { Database, Write } from './database';

/** One row of My Projects, read without opening the whole project. */
export type ProjectSummary = {
  id: string;
  title: string;
  modified: string;
  size: number;
  plugins: string[];
};

const JSON_INDENT = 2; // the same layout the Program writes

function pluginNames(plugins: unknown): string[] {
  if (!Array.isArray(plugins)) return [];
  return plugins.flatMap((entry) =>
    isFields(entry) && typeof entry.name === 'string' ? [entry.name] : [],
  );
}

// Stored data may come from a damaged or newer app, so it is checked like a file.
function readFields(projectText: string): Fields | undefined {
  try {
    const data: unknown = JSON.parse(projectText);
    return isFields(data) ? data : undefined;
  } catch {
    return undefined;
  }
}

/** The My Projects row for a project.json text, or undefined if the text has no id. */
export function summaryOf(projectText: string): ProjectSummary | undefined {
  const data = readFields(projectText);
  if (data === undefined || typeof data.id !== 'string') return undefined;
  return {
    id: data.id,
    title: typeof data.title === 'string' ? data.title : '',
    modified: typeof data.modified === 'string' ? data.modified : '',
    size: new TextEncoder().encode(projectText).length,
    plugins: pluginNames(data.plugins),
  };
}

function isAsset(value: unknown): value is ProjectAsset {
  if (!isFields(value)) return false;
  const texts = [value.id, value.name, value.type, value.hash, value.file];
  return texts.every((text) => typeof text === 'string') && typeof value.size === 'number';
}

/** The assets listed in project.json text, so a stored project's files can travel without opening it. */
export function assetsOf(projectText: string): ProjectAsset[] {
  const assets = readFields(projectText)?.assets;
  return Array.isArray(assets) ? assets.filter(isAsset) : [];
}

/** True for a My Projects row, as stored data may be damaged. */
export function isSummary(value: unknown): value is ProjectSummary {
  if (!isFields(value)) return false;
  const texts = [value.id, value.title, value.modified];
  return texts.every((text) => typeof text === 'string') && typeof value.size === 'number';
}

/** Changes one top-level field of project.json text, keeping the Program's field order and layout. */
export function withField(projectText: string, field: string, value: string): string {
  const data = readFields(projectText);
  if (data === undefined) throw new Error('The stored project is damaged');
  return `${JSON.stringify({ ...data, [field]: value }, null, JSON_INDENT)}\n`;
}

/** Every stored project, last changed first. */
export async function listProjects(database: Database): Promise<ProjectSummary[]> {
  const rows = await database.readAll('projectList');
  const summaries = rows.flatMap(([, value]) => (isSummary(value) ? [value] : []));
  return summaries.toSorted((first, second) => second.modified.localeCompare(first.modified));
}

export async function readProjectText(database: Database, id: string): Promise<string | undefined> {
  const text = await database.read('projects', id);
  return typeof text === 'string' ? text : undefined;
}

/** The writes that store a project and its My Projects row together. A deleted project stored again is no longer deleted. */
export function projectWrites(projectText: string): Write[] {
  const summary = summaryOf(projectText);
  if (summary === undefined) throw new Error('A project without an id cannot be stored');
  return [
    { store: 'projects', key: summary.id, value: projectText },
    { store: 'projectList', key: summary.id, value: summary },
    { store: 'deletedProjects', key: summary.id, remove: true },
  ];
}

/** Deletes a project for good, with everything stored for it. */
export function deleteProject(database: Database, id: string): Promise<void> {
  return database.write([
    { store: 'projects', key: id, remove: true },
    { store: 'projectList', key: id, remove: true },
    { store: 'viewState', key: id, remove: true },
    { store: 'backups', key: id, remove: true },
    { store: 'fileHandles', key: id, remove: true },
    { store: 'deletedProjects', key: id, remove: true },
  ]);
}

/** Renames a stored project without opening it. */
export async function renameStoredProject(
  database: Database,
  id: string,
  title: string,
): Promise<void> {
  const text = await readProjectText(database, id);
  if (text === undefined) return;
  await database.write(projectWrites(withField(text, 'title', title)));
}
