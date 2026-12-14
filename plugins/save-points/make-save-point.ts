import type { PluginApi } from '@rbs/plugin-api';
import type { SavePoint } from './save-point';

/** A save point of the project as it is now, and its save file: the same bytes Save writes, sounds and pictures included. */
export async function makeSavePoint(
  api: PluginApi,
  name: string,
  made: Date,
): Promise<{ savePoint: SavePoint; saveFile: Uint8Array }> {
  // Asked for first, so the save file and the details below are of the same moment.
  const saving = api.files.saveFile();
  const project = api.program.read();
  const savePoint: SavePoint = {
    id: crypto.randomUUID(),
    projectId: project.id,
    name,
    made: made.toISOString(),
    blockCount: Object.keys(project.blocks).length,
  };
  return { savePoint, saveFile: await saving };
}
