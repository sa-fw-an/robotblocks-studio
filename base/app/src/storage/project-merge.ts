import type { Position } from '@rbs/plugin-api';
import { readSaveFile } from '@rbs/program';
import type { AssetFiles, OpenProblem, Program } from '@rbs/program';
import { makeBlockId } from '../editor/fragments';
import { blobWrites, listBlobHashes } from './asset-blobs';
import type { Database } from './database';
import * as store from './project-store';

/** What a merge works with: the stored projects and files, and the open project. */
export type MergeParts = { database: Database; program: Program };

// The undo label, a text key like every step label (05 §4.5).
const MERGE_LABEL = 'storage.openChoice.mergeStep';

// The files are stored first, so the merge finds their bytes and adds them to this project (05 §10).
async function mergeText(parts: MergeParts, projectText: string, at: Position) {
  const storedAssetHashes = await listBlobHashes(parts.database);
  const merge = { label: MERGE_LABEL, at, makeId: makeBlockId, storedAssetHashes };
  return parts.program.merge(projectText, merge);
}

/** Adds a stored project's blocks to the open one, at `at`. The stored project doesn't change. */
export async function mergeProject(
  parts: MergeParts,
  id: string,
  at: Position,
): Promise<OpenProblem[]> {
  const text = await store.readProjectText(parts.database, id);
  if (text === undefined) throw new Error(`Project ${id} is not stored`);
  return mergeText(parts, text, at);
}

/** Adds another project's blocks and files to the open one, at `at`, from a save file or an example. It isn't added to My Projects. */
export async function mergeWithFiles(
  parts: MergeParts,
  projectText: string,
  assetFiles: AssetFiles,
  at: Position,
): Promise<OpenProblem[]> {
  const assets = store.assetsOf(projectText);
  await parts.database.write(await blobWrites(assets, assetFiles));
  return mergeText(parts, projectText, at);
}

/** Adds a save file's blocks and files to the open project, at `at`. */
export async function mergeFromFile(
  parts: MergeParts,
  bytes: Uint8Array,
  at: Position,
): Promise<OpenProblem[]> {
  const contents = readSaveFile(bytes);
  return mergeWithFiles(parts, contents.projectText, contents.assetFiles, at);
}
