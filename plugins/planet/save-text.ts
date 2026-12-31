import { base64ToBytes, bytesToBase64 } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import type { Answer } from './planet-request';

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** The save file as the text Planet keeps in a repo's projectData.json: base64. */
export function saveToText(saveFile: Uint8Array): string {
  return bytesToBase64(saveFile);
}

/** The save file in text from Planet, or undefined when the text is not one of this app's saves. */
export function textToSave(text: string): Uint8Array | undefined {
  if (text === '' || !BASE64.test(text)) return undefined;
  return base64ToBytes(text);
}

/** The project in a save Planet answered with, without opening it, or null when there is none to read. */
export async function readSavedProject(
  api: PluginApi,
  save: Answer<string>,
): Promise<Project | null> {
  const saveFile = save.isOk ? textToSave(save.value) : undefined;
  if (saveFile === undefined) return null;
  const read = await api.files.readFile(saveFile);
  return 'project' in read ? read.project : null;
}

// A remix's save comes as base64 of the URI-encoded JSON the repo keeps: here, the save's base64 in quotes.
/** The save file in a remix's answer, or undefined when it is not one of this app's saves. */
export function remixedToSave(encoded: string): Uint8Array | undefined {
  try {
    const json = decodeURIComponent(atob(encoded));
    // JSON.parse gives back only plain values, and the one wanted is checked to be text next.
    const kept = JSON.parse(json) as unknown;
    return typeof kept === 'string' ? textToSave(kept) : undefined;
  } catch {
    // Text that isn't base64, URI-encoded or JSON is not a save this app made.
    return undefined;
  }
}
