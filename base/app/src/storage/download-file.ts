import { downloadFile } from '@rbs/plugin-api';
import type { ProjectStorage } from './project-storage';

/** Downloads the open project as a save file named after its title, or after `untitled`, and gives back its bytes. */
export async function downloadProject(
  storage: Pick<ProjectStorage, 'saveToFile'>,
  untitled: string,
): Promise<Uint8Array> {
  const file = await storage.saveToFile(untitled);
  downloadFile(file.fileName, file.bytes, 'application/zip');
  return file.bytes;
}
