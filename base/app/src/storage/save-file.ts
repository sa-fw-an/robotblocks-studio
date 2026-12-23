import type { Project } from '@rbs/plugin-api';
import { checkSaveFile } from '@rbs/program';
import { downloadProject } from './download-file';
import { findFilePickers, mayWrite, unlessCancelled } from './file-pickers';
import type { FilePickers } from './file-pickers';
import { fileNameFor } from './project-files';
import type { ProjectStorage } from './project-storage';

/** Save writes back to the project's own file when it has one; Save as always asks for a new file. */
export type SaveWay = 'save' | 'saveAs';

/** The words saving needs: the name of an untitled project, and the file type's name in the picker. */
export type SaveWords = { untitled: string; fileType: string };

type SaveStorage = Pick<
  ProjectStorage,
  'saveToFile' | 'currentProject' | 'fileHandleOf' | 'keepFileHandle'
>;

// A file moved or deleted since it was kept is gone; any other problem goes on to the user.
async function isStillThere(handle: FileSystemFileHandle): Promise<boolean> {
  try {
    await handle.getFile();
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return false;
    throw error;
  }
}

// The kept file, if the user lets the app write to it and it is still there. Otherwise Save as asks.
async function findKeptFile(storage: SaveStorage, project: Project, way: SaveWay) {
  if (way === 'saveAs') return undefined;
  const kept = await storage.fileHandleOf(project.id);
  if (kept === undefined || !(await mayWrite(kept))) return undefined;
  return (await isStillThere(kept)) ? kept : undefined;
}

// The file to write, asked for first, while the key press or click still counts as the user's.
async function chooseFile(
  storage: SaveStorage,
  pickers: FilePickers,
  words: SaveWords,
  way: SaveWay,
) {
  const project = storage.currentProject();
  const kept = await findKeptFile(storage, project, way);
  if (kept !== undefined) return kept;
  const fileName = fileNameFor(project.title, words.untitled, 'rbs');
  const types = [{ description: words.fileType, accept: { 'application/zip': ['.rbs'] } }];
  return unlessCancelled(pickers.save(fileName, types));
}

async function writeFile(handle: FileSystemFileHandle, bytes: Uint8Array): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(new Uint8Array(bytes));
  await writable.close();
}

/** Saves the open project to a file on the device. Without file pickers it downloads a new file each time.
 * A file too big to open again is still written, as it may be the only copy, and then a ProjectFileError says so. */
export async function saveProjectFile(
  storage: SaveStorage,
  words: SaveWords,
  way: SaveWay,
): Promise<void> {
  const pickers = findFilePickers();
  if (pickers === undefined) {
    checkSaveFile(await downloadProject(storage, words.untitled));
    return;
  }
  const projectId = storage.currentProject().id;
  const handle = await chooseFile(storage, pickers, words, way);
  if (handle === undefined) return;
  const file = await storage.saveToFile(words.untitled);
  await writeFile(handle, file.bytes);
  await storage.keepFileHandle(projectId, handle);
  checkSaveFile(file.bytes);
}
