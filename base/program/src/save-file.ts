import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { UnzipFileInfo } from 'fflate';
import { ProjectFileError } from './read-project-file';

/** The added sounds and pictures in a save file, by their path inside it, like `assets/a1.wav`. */
export type AssetFiles = ReadonlyMap<string, Uint8Array>;

/** What a save file holds: the project.json text and its asset files. */
export type SaveFileContents = { projectText: string; assetFiles: AssetFiles };

const PROJECT_ENTRY = 'project.json';
const MEGABYTE = 1024 * 1024;
const MAX_ASSET_BYTES = 20 * MEGABYTE;
const MAX_ALL_ASSETS_BYTES = 100 * MEGABYTE;
const MAX_PROJECT_BYTES = 20 * MEGABYTE;
const MAX_ENTRIES = 1000;
/** A fixed time in every zip entry, so the same project always makes the same bytes. */
export const ZIP_ENTRY_TIME = new Date(1980, 0, 1);
const ZIP_START = [0x50, 0x4b];

/** Packs project.json and its asset files into one `.rbs` save file. */
export function writeSaveFile(contents: SaveFileContents): Uint8Array {
  const entries: Record<string, Uint8Array> = { [PROJECT_ENTRY]: strToU8(contents.projectText) };
  const paths = [...contents.assetFiles.keys()].toSorted();
  for (const path of paths) {
    const bytes = contents.assetFiles.get(path);
    if (bytes !== undefined) entries[path] = bytes;
  }
  return zipSync(entries, { mtime: ZIP_ENTRY_TIME });
}

function isZip(bytes: Uint8Array): boolean {
  return ZIP_START.every((byte, index) => bytes[index] === byte);
}

// A bare project.json is opened too, for tests and examples.
function readBareText(bytes: Uint8Array): SaveFileContents {
  if (bytes.length > MAX_PROJECT_BYTES) throw new ProjectFileError('projectTooBig');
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

function checkSizes(projectBytes: number, assetSizes: readonly number[]): void {
  if (projectBytes > MAX_PROJECT_BYTES) throw new ProjectFileError('projectTooBig');
  if (assetSizes.some((size) => size > MAX_ASSET_BYTES)) throw new ProjectFileError('assetTooBig');
  const allAssetsBytes = assetSizes.reduce((total, size) => total + size, 0);
  if (allAssetsBytes > MAX_ALL_ASSETS_BYTES) throw new ProjectFileError('assetsTooBig');
}

// Checked before unpacking, so a "zip bomb" or an odd path never gets unpacked.
function checkEntries(entries: readonly UnzipFileInfo[]): void {
  if (entries.length > MAX_ENTRIES) throw new ProjectFileError('tooManyFiles');
  if (!entries.every((entry) => isSafePath(entry.name))) throw new ProjectFileError('badPath');
  const project = entries.find((entry) => entry.name === PROJECT_ENTRY);
  if (project === undefined) throw new ProjectFileError('notAProject');
  const assets = entries.filter((entry) => entry.name !== PROJECT_ENTRY);
  checkSizes(
    project.originalSize,
    assets.map((entry) => entry.originalSize),
  );
}

function unzipAll(bytes: Uint8Array): Record<string, Uint8Array> {
  try {
    return unzipSync(bytes);
  } catch {
    throw new ProjectFileError('damaged');
  }
}

// A zip can claim a smaller size than an entry really has, so the real bytes are checked too.
function unpack(bytes: Uint8Array): SaveFileContents {
  const files = unzipAll(bytes);
  const assetFiles = new Map<string, Uint8Array>();
  for (const [path, fileBytes] of Object.entries(files)) {
    if (path !== PROJECT_ENTRY && !path.endsWith('/')) assetFiles.set(path, fileBytes);
  }
  const projectBytes = files[PROJECT_ENTRY];
  if (projectBytes === undefined) throw new ProjectFileError('notAProject');
  checkSizes(
    projectBytes.length,
    [...assetFiles.values()].map((fileBytes) => fileBytes.length),
  );
  return { projectText: strFromU8(projectBytes), assetFiles };
}

/** Throws if this save file couldn't be opened, like one with too many sounds. It unpacks nothing, so it is quick. */
export function checkSaveFile(bytes: Uint8Array): void {
  checkEntries(listEntries(bytes));
}

/** Reads a `.rbs` save file, or a bare project.json, into its parts. Nothing in it is ever run. */
export function readSaveFile(bytes: Uint8Array): SaveFileContents {
  if (!isZip(bytes)) return readBareText(bytes);
  checkSaveFile(bytes);
  return unpack(bytes);
}
