import { downloadFile } from '@rbs/plugin-api';
import type { ProjectStorage } from './project-storage';

/** Downloads the open project as a save file named after its title, or after `untitled` (05 §11.3). */
export async function downloadProject(
  storage: Pick<ProjectStorage, 'saveToFile'>,
  untitled: string,
): Promise<void> {
  const file = await storage.saveToFile(untitled);
  downloadFile(file.fileName, file.bytes, 'application/zip');
}
