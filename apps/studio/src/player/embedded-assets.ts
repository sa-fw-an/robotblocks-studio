import { base64ToBytes } from '@rbs/plugin-api';
import type { AssetsApi } from '@rbs/plugin-api';

/** The play-only page's asset store: it reads the files in the page, by asset id, and can't keep new ones. */
export function makeEmbeddedAssets(files: ReadonlyMap<string, string>): AssetsApi {
  return {
    store: () => Promise.reject(new Error('This page keeps no new pictures or sounds')),
    read: (asset) => {
      const text = files.get(asset.id);
      return Promise.resolve(text === undefined ? undefined : base64ToBytes(text));
    },
  };
}
