import type { Project, ReadFileResult } from '@rbs/plugin-api';
import { ProjectFileError, readSaveFile } from '@rbs/program';
import type { Program } from '@rbs/program';
import { blobWrites } from './asset-blobs';
import type { Database } from './database';

/** What reading a save file works with: the stored files, and the Program that knows the plugins' upgrades. */
export type ReadFileParts = { database: Database; program: Program };

// The project is checked before its files are kept, so a broken file keeps nothing.
async function readCheckedProject(parts: ReadFileParts, bytes: Uint8Array): Promise<Project> {
  const contents = readSaveFile(bytes);
  const { project } = parts.program.check(contents.projectText);
  await parts.database.write(await blobWrites(project.assets, contents.assetFiles));
  return project;
}

/** Reads save file bytes the way opening does, but leaves the open project and My Projects as they are. */
export async function readFileWithoutOpening(
  parts: ReadFileParts,
  bytes: Uint8Array,
): Promise<ReadFileResult> {
  try {
    return { project: await readCheckedProject(parts, bytes) };
  } catch (error) {
    if (error instanceof ProjectFileError) return { problem: error.problem };
    throw error;
  }
}
