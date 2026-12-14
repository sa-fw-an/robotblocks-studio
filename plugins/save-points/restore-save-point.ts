import type { PluginApi } from '@rbs/plugin-api';
import { canRestore, restoreStep } from './restore-step';
import type { SavePoint, SavePointFiles } from './save-point';

// The files go back into this browser first, so the restored blocks find them at once.
async function storeFiles(api: PluginApi, savePoint: SavePoint, files: SavePointFiles) {
  for (const asset of savePoint.project.assets) {
    const bytes = files[asset.hash];
    if (bytes !== undefined) await api.assets.store({ name: asset.name, type: asset.type, bytes });
  }
}

/** Turns the project back into the save point in one edit step, so Undo brings the work before it back. Gives back false when the save point is from older plugins. */
export async function restoreSavePoint(
  api: PluginApi,
  savePoint: SavePoint,
  files: SavePointFiles,
): Promise<boolean> {
  if (!canRestore(api.program.read(), savePoint.project)) return false;
  await storeFiles(api, savePoint, files);
  api.program.apply(restoreStep(api.program.read(), savePoint.project));
  return true;
}
