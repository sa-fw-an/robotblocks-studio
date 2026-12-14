import type { PluginApi } from '@rbs/plugin-api';
import type { SavePoint, SavePointFiles } from './save-point';

// A file this browser no longer has is left out: restoring it shows "missing file", as opening would.
async function readFiles(api: PluginApi, savePoint: SavePoint): Promise<SavePointFiles> {
  const files: SavePointFiles = {};
  for (const asset of savePoint.project.assets) {
    const bytes = await api.assets.read(asset);
    if (bytes !== undefined) files[asset.hash] = bytes;
  }
  return files;
}

/** A save point of the project as it is now, and the bytes of its files. */
export async function makeSavePoint(
  api: PluginApi,
  name: string,
  made: Date,
): Promise<{ savePoint: SavePoint; files: SavePointFiles }> {
  const project = structuredClone(api.program.read());
  const savePoint = { id: crypto.randomUUID(), name, made: made.toISOString(), project };
  return { savePoint, files: await readFiles(api, savePoint) };
}
