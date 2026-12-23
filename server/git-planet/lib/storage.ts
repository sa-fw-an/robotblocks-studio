import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readCount } from '../../config.ts';
import { httpError } from './http-error.ts';

const MB = 1_000_000;
const DEFAULT_STORAGE_MB = 2_000;
// Far more than a project with sounds and hundreds of versions takes, with the offers waiting on it.
const MOST_PROJECT_BYTES = 35 * MB;
/** What the offers waiting on a project may take together. The rest is always left for its owner. */
export const OFFERS_SHARE_BYTES = 5 * MB;
// A disk gives out space in blocks, and `stat` counts them in units of this size.
const BLOCK_BYTES = 512;
/** The bytes each project takes on the disk, by the folder of its repo, and which folder of repos was measured. */
const known = { sizes: new Map<string, number>(), reposFolder: '' };

/** The most Planet's local repos may take together, from PLANET_STORAGE_MB. */
export function readStorageLimit(): number {
  return readCount(process.env.PLANET_STORAGE_MB, 'PLANET_STORAGE_MB', DEFAULT_STORAGE_MB) * MB;
}

// A file git moves away while this counts takes no space there any more.
function fileBytes(path: string): number {
  return (statSync(path, { throwIfNoEntry: false })?.blocks ?? 0) * BLOCK_BYTES;
}

/** The bytes a folder takes on the disk, with all that is in it. 0 when there is none. */
export function folderBytes(folder: string): number {
  if (!existsSync(folder)) return 0;
  const names = readdirSync(folder, { recursive: true, encoding: 'utf8' });
  return names.reduce((total, name) => total + fileBytes(join(folder, name)), 0);
}

/** Measures one project's folder again, after a change to it. */
export function noteSize(folder: string): void {
  known.sizes.set(folder, folderBytes(folder));
}

function measureAll(reposFolder: string): void {
  known.sizes.clear();
  known.reposFolder = reposFolder;
  if (!existsSync(reposFolder)) return;
  for (const name of readdirSync(reposFolder)) noteSize(join(reposFolder, name));
}

// Projects may have been deleted by hand. Only looks which are left: measuring all of a full Planet takes seconds.
function forgetDeleted(): void {
  for (const folder of known.sizes.keys()) {
    if (!existsSync(folder)) known.sizes.delete(folder);
  }
}

function totalBytes(): number {
  return [...known.sizes.values()].reduce((total, bytes) => total + bytes, 0);
}

/** Throws when `bytes` more would take a project (413) or all of Planet (507) over its limit. */
export function checkSpace(folder: string, bytes: number): void {
  const reposFolder = dirname(folder);
  if (known.reposFolder !== reposFolder) measureAll(reposFolder);
  const hasRoom = () => totalBytes() + bytes <= readStorageLimit();
  if (!hasRoom()) forgetDeleted();
  if (!hasRoom()) throw httpError(507, 'planet-full');
  if ((known.sizes.get(folder) ?? 0) + bytes > MOST_PROJECT_BYTES) {
    throw httpError(413, 'project-full');
  }
}
