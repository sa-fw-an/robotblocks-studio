import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { UnzipFileInfo } from 'fflate';
import { ProjectFileError } from './read-project-file';

/** The added sounds and pictures in a save file, by their path inside it, like `assets/a1.wav` (05 §3.4). */
export type AssetFiles = ReadonlyMap<string, Uint8Array>;

/** What a save file holds: the project.json text and its asset files. */
export type SaveFileContents = { projectText: string; assetFiles: AssetFiles };

const PROJECT_ENTRY = 'project.json';
const MEGABYTE = 1024 * 1024;
// Limits from 05 §12, not final.
const MAX_ASSET_BYTES = 20 * MEGABYTE;
const MAX_ALL_ASSETS_BYTES = 100 * MEGABYTE;
const MAX_PROJECT_BYTES = 20 * MEGABYTE;
const MAX_ENTRIES = 1000;
// A fixed time in every entry, so the same project always makes the same bytes (05 §7.4).
const ENTRY_TIME = new Date(1980, 0, 1);
const ZIP_START = [0x50, 0x4b];

/** Packs project.json and its asset files into one `.rbs` save file (05 §7.1). */
export function writeSaveFile(contents: SaveFileContents): Uint8Array {
  const entries: Record<string, Uint8Array> = { [PROJECT_ENTRY]: strToU8(contents.projectText) };
  const paths = [...contents.assetFiles.keys()].toSorted();
  for (const path of paths) {
    const bytes = contents.assetFiles.get(path);
    if (bytes !== undefined) entries[path] = bytes;
  }
  return zipSync(entries, { mtime: ENTRY_TIME });
}

function isZip(bytes: Uint8Array): boolean {
  return ZIP_START.every((byte, index) => bytes[index] === byte);
}

// A bare project.json is opened too, for tests and examples (05 §7.1).
function readBareText(bytes: Uint8Array): SaveFileContents {
  try {
    return {
      projectText: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
      assetFiles: new Map(),
    };
  } catch {
    throw new ProjectFileError('notAProject');
  }
}

function listEntries(bytes: Uint8Array): UnzipFileInfo[] {
  const entries: UnzipFileInfo[] = [];
  try {
    unzipSync(bytes, {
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

function isSafePath(path: string): boolean {
  return !path.startsWith('/') && !path.includes('\\') && !path.split('/').includes('..');
}

// Checked before unpacking, so a "zip bomb" or an odd path never gets unpacked (05 §12).
function checkEntries(entries: readonly UnzipFileInfo[]): void {
  if (entries.length > MAX_ENTRIES) throw new ProjectFileError('tooManyFiles');
  if (!entries.every((entry) => isSafePath(entry.name))) throw new ProjectFileError('badPath');
  const assets = entries.filter((entry) => entry.name !== PROJECT_ENTRY);
  const project = entries.find((entry) => entry.name === PROJECT_ENTRY);
  if (project === undefined) throw new ProjectFileError('notAProject');
  if (project.originalSize > MAX_PROJECT_BYTES) throw new ProjectFileError('projectTooBig');
  if (assets.some((entry) => entry.originalSize > MAX_ASSET_BYTES)) {
    throw new ProjectFileError('assetTooBig');
  }
  const allAssetsBytes = assets.reduce((total, entry) => total + entry.originalSize, 0);
  if (allAssetsBytes > MAX_ALL_ASSETS_BYTES) throw new ProjectFileError('assetsTooBig');
}

function unpack(bytes: Uint8Array): SaveFileContents {
  const files = unzipSync(bytes);
  const assetFiles = new Map<string, Uint8Array>();
  for (const [path, fileBytes] of Object.entries(files)) {
    if (path !== PROJECT_ENTRY && !path.endsWith('/')) assetFiles.set(path, fileBytes);
  }
  const projectBytes = files[PROJECT_ENTRY];
  if (projectBytes === undefined) throw new ProjectFileError('notAProject');
  return { projectText: strFromU8(projectBytes), assetFiles };
}

/** Reads a `.rbs` save file, or a bare project.json, into its parts. Nothing in it is ever run (05 §7, §12). */
export function readSaveFile(bytes: Uint8Array): SaveFileContents {
  if (!isZip(bytes)) return readBareText(bytes);
  checkEntries(listEntries(bytes));
  return unpack(bytes);
}
