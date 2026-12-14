import type { PluginApi } from '@rbs/plugin-api';
import { restoreStep } from './restore-step';

/** Reads a save point's save file the way opening does, upgrades included, and puts it in place of the project in one edit step, so Undo brings the work before it back. Gives back the problem when the file can't be read. */
export async function restoreSavePoint(
  api: PluginApi,
  saveFile: Uint8Array,
): Promise<string | undefined> {
  const read = await api.files.readFile(saveFile);
  if ('problem' in read) return read.problem;
  api.program.apply(restoreStep(api.program.read(), read.project));
  return undefined;
}
