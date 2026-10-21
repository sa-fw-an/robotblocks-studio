import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readSaveFile } from '@rbs/program';
import { blobWrites } from './asset-blobs';
import type { Database, Write } from './database';
import { makeSaveFile, settleSameProject } from './project-files';
import type { ChooseForSameProject } from './project-files';
import { assetsOf, listProjects, projectWrites, readProjectText } from './project-store';

const PROJECTS_FOLDER = 'projects/';
const SETTINGS_ENTRY = 'settings.json';
const ENTRY_TIME = new Date(1980, 0, 1);
const MAX_ENTRY_BYTES = 120 * 1024 * 1024; // one save file at its limits (05 §12)

/** One zip with every stored project as a save file, plus the user settings. Nothing is uploaded (10 §7.5). */
export async function exportAll(database: Database): Promise<Uint8Array> {
  const entries: Record<string, Uint8Array> = {};
  for (const summary of await listProjects(database)) {
    const text = await readProjectText(database, summary.id);
    if (text === undefined) continue;
    entries[`${PROJECTS_FOLDER}${summary.id}.rbs`] = await makeSaveFile(
      database,
      text,
      assetsOf(text),
    );
  }
  const settings = Object.fromEntries(await database.readAll('settings'));
  entries[SETTINGS_ENTRY] = strToU8(JSON.stringify(settings));
  return zipSync(entries, { mtime: ENTRY_TIME });
}

async function projectFileWrites(
  database: Database,
  fileBytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<Write[]> {
  const contents = readSaveFile(fileBytes);
  const projectText = await settleSameProject(database, contents.projectText, choose);
  const blobs = await blobWrites(assetsOf(projectText), contents.assetFiles);
  return [...projectWrites(projectText), ...blobs];
}

function isBackupEntry(path: string): boolean {
  return path === SETTINGS_ENTRY || (path.startsWith(PROJECTS_FOLDER) && path.endsWith('.rbs'));
}

function settingsWrites(settingsBytes: Uint8Array | undefined): Write[] {
  if (settingsBytes === undefined) return [];
  const settings: unknown = JSON.parse(strFromU8(settingsBytes));
  if (typeof settings !== 'object' || settings === null) return [];
  const entries: [string, unknown][] = Object.entries(settings);
  return entries.map(([key, value]) => ({ store: 'settings', key, value }));
}

/** Adds the projects and settings from an Export all zip. A same-id project is never replaced without asking. */
export async function importBackup(
  database: Database,
  backupBytes: Uint8Array,
  choose: ChooseForSameProject,
): Promise<void> {
  // Only known entries are unpacked, and none bigger than a save file can be (05 §12).
  const files = unzipSync(backupBytes, {
    filter: (entry) => isBackupEntry(entry.name) && entry.originalSize <= MAX_ENTRY_BYTES,
  });
  const writes = settingsWrites(files[SETTINGS_ENTRY]);
  for (const [path, fileBytes] of Object.entries(files)) {
    if (path === SETTINGS_ENTRY) continue;
    writes.push(...(await projectFileWrites(database, fileBytes, choose)));
  }
  await database.write(writes);
}
