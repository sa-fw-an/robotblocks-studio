import type { PluginApi } from '@rbs/plugin-api';
import { restoreStep } from './restore-step';

/** Reads a save point's save file the way opening does, upgrades included, and puts it in place of the project in one edit step, so Undo brings the work before it back. `keepWork` runs first, once the file is read. Gives back the problem when the file can't be read. */
export async function restoreSavePoint(
  api: PluginApi,
  saveFile: Uint8Array,
  keepWork: () => Promise<void>,
): Promise<string | undefined> {
  const openId = api.program.read().id;
  const read = await api.files.readFile(saveFile);
  if ('problem' in read) return read.problem;
  // Reading and keeping take a moment, and another project opened meanwhile must not be written over.
  if (api.program.read().id !== openId) return 'otherOpen';
  await keepWork();
  if (api.program.read().id !== openId) return 'otherOpen';
  api.program.apply(restoreStep(api.program.read(), read.project));
  return undefined;
}
