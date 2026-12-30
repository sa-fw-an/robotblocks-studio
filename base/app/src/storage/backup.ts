import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { UnzipFileInfo } from 'fflate';
import { checkSaveFile, ProjectFileError, readSaveFile, ZIP_ENTRY_TIME } from '@rbs/program';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject } from '@rbs/plugin-api';
import { blobWrites } from './asset-blobs';
import type { Database, Write } from './database';
import { deletedCopyWrites } from './deleted-projects';
import { makeSaveFile, settleSameProject } from './project-files';
import type { ChooseForSameProject } from './project-files';
import { assetsOf, listProjects, projectWrites, readProjectText, summaryOf } from './project-store';
import { isPlainValue, readUserSettings } from './user-settings';

const PROJECTS_FOLDER = 'projects/';
const SETTINGS_ENTRY = 'settings.json';
const MEGABYTE = 1024 * 1024;
const MAX_ENTRY_BYTES = 120 * MEGABYTE; // one save file at its limits
// The same entry limit as a save file, and a total a browser tab can hold.
const MAX_BACKUP_ENTRIES = 1000;
const MAX_BACKUP_BYTES = 500 * MEGABYTE;

/** The open project's id and text, when a full disk keeps its newest changes out of storage. */
export type UnsavedProject = { id: string; text: string };

/** One zip with every stored project as a save file, plus the user settings. Nothing is uploaded.
 * An open project that can't be saved comes as it is now, not as it was last stored. */
export async function exportAll(database: Database, unsaved?: UnsavedProject): Promise<Uint8Array> {
  const entries: Record<string, Uint8Array> = {};
  for (const summary of await listProjects(database)) {
    const text =
      summary.id === unsaved?.id ? unsaved.text : await readProjectText(database, summary.id);
    if (text === undefined) continue;
    entries[`${PROJECTS_FOLDER}${summary.id}.rbs`] = await makeSaveFile(
      database,
      text,
      assetsOf(text),
    );
  }
  const settings = Object.fromEntries(await database.readAll('settings'));
  entries[SETTINGS_ENTRY] = strToU8(JSON.stringify(settings));
  return zipSync(entries, { mtime: ZIP_ENTRY_TIME });
}

async function projectFileWrites(
  database: Database,
  fileBytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<Write[]> {
  const contents = readSaveFile(fileBytes);
  if (summaryOf(contents.projectText) === undefined) throw new ProjectFileError('damaged');
  const projectText = await settleSameProject(database, contents.projectText, choose);
  const blobs = await blobWrites(assetsOf(projectText), contents.assetFiles);
  return [
    ...(await keepStoredWrites(database, projectText)),
    ...projectWrites(projectText),
    ...blobs,
  ];
}

// The project stored under this id now goes to Recently deleted, unless the backup holds the very same one.
async function keepStoredWrites(database: Database, projectText: string): Promise<Write[]> {
  const stored = await readProjectText(database, summaryOf(projectText)?.id ?? '');
  return stored === undefined || stored === projectText ? [] : deletedCopyWrites(stored);
}

function isBackupEntry(path: string): boolean {
  return path === SETTINGS_ENTRY || (path.startsWith(PROJECTS_FOLDER) && path.endsWith('.rbs'));
}

function parseSettings(settingsBytes: Uint8Array): unknown {
  try {
    return JSON.parse(strFromU8(settingsBytes));
  } catch {
    throw new ProjectFileError('damaged');
  }
}

// Only the settings this browser has no value for, so the user's own choices and My Blocks are never replaced.
// Null means the user reset it, so it counts as no value.
async function findNewSettings(
  database: Database,
  settingsBytes: Uint8Array | undefined,
): Promise<PlainObject> {
  const settings = settingsBytes === undefined ? {} : parseSettings(settingsBytes);
  if (!isPlainValue(settings) || !isPlainObject(settings)) return {};
  const own = await readUserSettings(database);
  const entries = Object.entries(settings).filter(([name]) => (own[name] ?? null) === null);
  return Object.fromEntries(entries);
}

function listBackupEntries(backupBytes: Uint8Array): UnzipFileInfo[] {
  const entries: UnzipFileInfo[] = [];
  try {
    unzipSync(backupBytes, {
      filter: (entry) => {
        entries.push(entry);
        return false;
      },
    });
  } catch {
    throw new ProjectFileError('damaged');
  }
  return entries;
}

function unpackBackup(backupBytes: Uint8Array): Record<string, Uint8Array> {
  try {
    return unzipSync(backupBytes, { filter: (entry) => isBackupEntry(entry.name) });
  } catch {
    throw new ProjectFileError('damaged');
  }
}

// Checked before unpacking, so a "zip bomb" never gets unpacked.
function checkBackupEntries(entries: readonly UnzipFileInfo[]): void {
  if (entries.length > MAX_BACKUP_ENTRIES) throw new ProjectFileError('tooManyFiles');
  const sizes = entries
    .filter((entry) => isBackupEntry(entry.name))
    .map((entry) => entry.originalSize);
  const allBytes = sizes.reduce((total, size) => total + size, 0);
  if (sizes.some((size) => size > MAX_ENTRY_BYTES) || allBytes > MAX_BACKUP_BYTES) {
    throw new ProjectFileError('backupTooBig');
  }
}

/** Throws if this backup couldn't be imported again, as when it is too big. */
export function checkBackup(backupBytes: Uint8Array): void {
  checkBackupEntries(listBackupEntries(backupBytes));
  for (const [path, fileBytes] of Object.entries(unpackBackup(backupBytes))) {
    if (path !== SETTINGS_ENTRY) checkSaveFile(fileBytes);
  }
}

/** What an import stored: the projects' ids, and the settings by name. */
export type StoredFromBackup = { projectIds: string[]; settings: PlainObject };

/** Adds the projects and settings from an Export all zip, and gives back what it stored. A same-id project is never replaced without asking. */
export async function importBackup(
  database: Database,
  backupBytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<StoredFromBackup> {
  checkBackupEntries(listBackupEntries(backupBytes));
  const files = unpackBackup(backupBytes);
  if (Object.keys(files).length === 0) throw new ProjectFileError('notAProject');
  const settings = await findNewSettings(database, files[SETTINGS_ENTRY]);
  const writes: Write[] = Object.entries(settings).map(([key, value]) => ({
    store: 'settings',
    key,
    value,
  }));
  for (const [path, fileBytes] of Object.entries(files)) {
    if (path === SETTINGS_ENTRY) continue;
    writes.push(...(await projectFileWrites(database, fileBytes, choose)));
  }
  await database.write(writes);
  const projectIds = writes
    .filter((entry) => entry.store === 'projectList')
    .map((entry) => entry.key);
  return { projectIds, settings };
}
