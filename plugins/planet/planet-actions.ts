import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { base64ToBytes, bytesToBase64 } from './base64';
import { fetchSaveFile } from './planet-calls';
import type { Answer, Entry } from './planet-calls';

/** What the person typed in the Publish dialog, and the picture it made. */
export type PublishForm = {
  title: string;
  description: string;
  // As typed: words split by spaces or commas.
  tags: string;
  thumbnail: string | null;
};

/** The tags typed in one box, split by spaces or commas, each once. The server checks each one. */
export function splitTags(typed: string): string[] {
  const tags = typed.split(/[\s,]+/).filter((tag) => tag !== '');
  return [...new Set(tags)];
}

/** The entry to send: the form's words, and the open project's save file with its sounds and pictures. */
export async function makeEntry(api: PluginApi, form: PublishForm): Promise<Entry> {
  const file = bytesToBase64(await api.files.saveFile());
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    tags: splitTags(form.tags),
    file,
    thumbnail: form.thumbnail,
  };
}

/** Opens a save file, as fetched, the way Open a file… does, so it is checked and upgraded. Gives back undefined once it opened, or the text key that says why not. */
export async function openFetched(
  api: PluginApi,
  file: Answer<string>,
  title: string,
): Promise<string | undefined> {
  if (!file.isOk) return file.problem;
  const isOpened = await api.files.openProject({ bytes: base64ToBytes(file.value), title });
  return isOpened ? undefined : 'done.notOpened';
}

/** Opens a shared project's newest version. Gives back undefined once it opened, or the text key that says why not. */
export async function openShared(
  api: PluginApi,
  server: ServerCheckService,
  project: { id: string; title: string },
): Promise<string | undefined> {
  return openFetched(api, await fetchSaveFile(server, project.id), project.title);
}
