import type { ProjectAsset } from '@rbs/plugin-api';
import { writeSaveFile } from '@rbs/program';
import { readAssetFiles } from './asset-blobs';
import type { Database } from './database';
import { summaryOf, withField } from './project-store';

/** What to do when a project with the same id is already stored: replace it, or keep both, the new one as a copy with this title. */
export type SameProjectChoice = 'replace' | { copyTitle: string };

/** Asks the user what to do about a stored project with this title. */
export type ChooseForSameProject = (title: string) => Promise<SameProjectChoice>;

const NOT_ALLOWED_IN_FILE_NAMES = /[<>:"/\\|?*]|\p{Cc}/gu;

/** A file name made from the title and an extension like `rbs`, without characters Windows, macOS or iPadOS refuse. */
export function fileNameFor(title: string, untitled: string, extension: string): string {
  const cleaned = title.replace(NOT_ALLOWED_IN_FILE_NAMES, '').trim().replace(/^\.+/, '');
  return `${cleaned === '' ? untitled : cleaned}.${extension}`;
}

/** Makes the `.rbs` save file for a project, with its asset files from browser storage. */
export async function makeSaveFile(
  database: Database,
  projectText: string,
  assets: readonly ProjectAsset[],
): Promise<Uint8Array> {
  return writeSaveFile({ projectText, assetFiles: await readAssetFiles(database, assets) });
}

/** The device file a project was opened from or saved to. Read back from browser storage, so it is checked. */
export async function fileHandleOf(database: Database, id: string) {
  const handle = await database.read('fileHandles', id);
  return handle instanceof FileSystemFileHandle ? handle : undefined;
}

/** Keeps the device file a project was opened from or saved to, so Save can write back to it. */
export function keepFileHandle(database: Database, id: string, handle: FileSystemFileHandle) {
  return database.write([{ store: 'fileHandles', key: id, value: handle }]);
}

// Keep both gives the new copy a new id, so opening a friend's copy never overwrites your own.
export async function settleSameProject(
  database: Database,
  projectText: string,
  choose: ChooseForSameProject,
): Promise<string> {
  const summary = summaryOf(projectText);
  if (summary === undefined) return projectText;
  // Only a project listed in My Projects is in the way. A deleted one is stored too.
  if ((await database.read('projectList', summary.id)) === undefined) return projectText;
  const choice = await choose(summary.title);
  if (choice === 'replace') return projectText;
  return withField(withField(projectText, 'id', newProjectId()), 'title', choice.copyTitle);
}

const PROJECT_ID_BYTES = 16;

/** A new random project id, like `p_1b9d6bcd…`. */
export function newProjectId(): string {
  // Not randomUUID: browsers leave it out on plain-http pages, like a phone on the local network.
  const bytes = crypto.getRandomValues(new Uint8Array(PROJECT_ID_BYTES));
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `p_${hex}`;
}
