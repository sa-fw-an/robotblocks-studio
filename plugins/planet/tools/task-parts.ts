import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';
import type { Answer } from '../planet-request';
import type { PlanetState } from '../planet-state';
import { textToSave } from '../save-text';

/** What each task needs: the plugin's api, the server-check service that finds the server, and Planet's state. */
export type TaskParts = { api: PluginApi; server: ServerCheckService; planet: PlanetState };

// Each task gives back the text key that says how it went: `done.…` or `problems.…`.

/** Opens a save file the way Open a file… does, so it is checked and upgraded. Gives back undefined once
 * it opened, or the text key that says why not. */
export async function openSaveFile(
  api: PluginApi,
  saveFile: Uint8Array | undefined,
  title: string,
): Promise<string | undefined> {
  if (saveFile === undefined) return 'problems.notOurs';
  const isOpened = await api.files.openProject({ bytes: saveFile, title });
  return isOpened ? undefined : 'done.notOpened';
}

/** Opens save text as fetched from Planet. */
export async function openFetched(
  api: PluginApi,
  save: Answer<string>,
  title: string,
): Promise<string | undefined> {
  if (!save.isOk) return save.problem;
  return openSaveFile(api, textToSave(save.value), title);
}
