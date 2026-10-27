import type { AssetsApi } from '@rbs/plugin-api';

/** Turns bytes into base64 text, one character per byte first, as `btoa` needs. */
export function bytesToBase64(bytes: Uint8Array): string {
  let characters = '';
  for (const byte of bytes) characters += String.fromCharCode(byte);
  return btoa(characters);
}

function bytesFromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

/** The play-only page's asset store: it reads the files in the page, by asset id, and can't keep new ones. */
export function makeEmbeddedAssets(files: ReadonlyMap<string, string>): AssetsApi {
  return {
    store: () => Promise.reject(new Error('This page keeps no new pictures or sounds')),
    read: (asset) => {
      const text = files.get(asset.id);
      return Promise.resolve(text === undefined ? undefined : bytesFromBase64(text));
    },
  };
}
