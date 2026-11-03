import type { Project } from '@rbs/plugin-api';
import { isFields } from '@rbs/program';
import type { Database } from './database';
import { fileNameFor, makeSaveFile } from './project-files';
import { assetsOf, summaryOf } from './project-store';

// Upgrade steps change the saved format or a plugin's saved version, so a changed one means they ran (05 §8.1).
function wasUpgraded(storedText: string, opened: Project): boolean {
  const stored: unknown = JSON.parse(storedText);
  if (!isFields(stored)) return false;
  if (stored.format !== opened.format) return true;
  const storedPlugins: unknown[] = Array.isArray(stored.plugins) ? stored.plugins : [];
  return storedPlugins.some(
    (entry) =>
      isFields(entry) &&
      opened.plugins.some(
        (plugin) => plugin.name === entry.name && plugin.version !== entry.version,
      ),
  );
}

/** Keeps the stored text of a project that opening just upgraded, before the first save writes over it (05 §8.1). One backup per project: the newest upgrade's. */
export async function keepUpgradeBackup(
  database: Database,
  storedText: string,
  opened: Project,
): Promise<void> {
  if (!wasUpgraded(storedText, opened)) return;
  await database.write([{ store: 'backups', key: opened.id, value: storedText }]);
}

/** The ids of the projects that have a backup from before an upgrade. */
export async function listUpgradeBackups(database: Database): Promise<Set<string>> {
  const rows = await database.readAll('backups');
  return new Set(rows.map(([id]) => id));
}

/** A project's backup from before its upgrade, as a save file named after its title. */
export async function upgradeBackupFile(
  database: Database,
  id: string,
  untitled: string,
): Promise<{ fileName: string; bytes: Uint8Array }> {
  const projectText = await database.read('backups', id);
  if (typeof projectText !== 'string') throw new Error(`Project ${id} has no backup`);
  const title = summaryOf(projectText)?.title ?? '';
  const bytes = await makeSaveFile(database, projectText, assetsOf(projectText));
  return { fileName: fileNameFor(title, untitled, 'rbs'), bytes };
}
