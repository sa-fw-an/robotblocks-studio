import type { ProjectAsset } from '@rbs/plugin-api';
import { writeSaveFile } from '@rbs/program';
import { readAssetFiles } from './asset-blobs';
import type { Database } from './database';
import { readProjectText, summaryOf, withField } from './project-store';

/** What to do when a project with the same id is already stored (05 §11.3). */
export type SameProjectChoice = 'replace' | 'keepBoth';

/** Asks the user what to do about a stored project with this title. */
export type ChooseForSameProject = (title: string) => Promise<SameProjectChoice>;

const NOT_ALLOWED_IN_FILE_NAMES = /[<>:"/\\|?*]|\p{Cc}/gu;

/** A file name made from the title and an extension like `rbs`, without characters Windows, macOS or iPadOS refuse (10 §8). */
export function fileNameFor(title: string, untitled: string, extension: string): string {
  const cleaned = title.replace(NOT_ALLOWED_IN_FILE_NAMES, '').trim().replace(/^\.+/, '');
  return `${cleaned === '' ? untitled : cleaned}.${extension}`;
}

/** Makes the `.rbs` save file for a project, with its asset files from browser storage (05 §7). */
export async function makeSaveFile(
  database: Database,
  projectText: string,
  assets: readonly ProjectAsset[],
): Promise<Uint8Array> {
  return writeSaveFile({ projectText, assetFiles: await readAssetFiles(database, assets) });
}

// Keep both gives the new copy a new id, so opening a friend's copy never overwrites your own (05 §11.3).
export async function settleSameProject(
  database: Database,
  projectText: string,
  choose: ChooseForSameProject,
): Promise<string> {
  const summary = summaryOf(projectText);
  if (summary === undefined) return projectText;
  if ((await readProjectText(database, summary.id)) === undefined) return projectText;
  const choice = await choose(summary.title);
  return choice === 'replace' ? projectText : withField(projectText, 'id', newProjectId());
}

const PROJECT_ID_BYTES = 16;

/** A new random project id, like `p_1b9d6bcd…`. */
export function newProjectId(): string {
  // Not randomUUID: browsers leave it out on plain-http pages, like a phone on the local network.
  const bytes = crypto.getRandomValues(new Uint8Array(PROJECT_ID_BYTES));
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `p_${hex}`;
}
