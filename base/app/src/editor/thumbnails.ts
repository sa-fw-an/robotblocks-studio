import { createContext, useContext, useEffect, useState } from 'react';
import type { AssetsApi, ProjectAsset } from '@rbs/plugin-api';

/** The project's pictures as page addresses for thumbnails, each read once from the asset store (08 §4.2). */
export type Thumbnails = {
  /** The picture's address when it has been read already, so a redraw shows it at once. */
  readyAddress(asset: ProjectAsset): string | undefined;
  /** Reads the picture once per file; undefined when this browser doesn't have it. */
  loadAddress(asset: ProjectAsset): Promise<string | undefined>;
};

/** Makes the thumbnail cache, keyed by each file's content hash, so equal files share one address. */
export function makeThumbnails(readAsset: AssetsApi['read']): Thumbnails {
  const ready = new Map<string, string>();
  const loads = new Map<string, Promise<string | undefined>>();
  async function load(asset: ProjectAsset): Promise<string | undefined> {
    const bytes = await readAsset(asset);
    if (bytes === undefined) return undefined;
    const address = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: asset.type }));
    ready.set(asset.hash, address);
    return address;
  }
  return {
    readyAddress: (asset) => ready.get(asset.hash),
    loadAddress(asset) {
      const known = loads.get(asset.hash) ?? load(asset);
      loads.set(asset.hash, known);
      return known;
    },
  };
}

// Blocks drawn outside the editor, like a palette with no project, have no pictures to show.
const NO_THUMBNAILS: Thumbnails = {
  readyAddress: () => undefined,
  loadAddress: () => Promise.resolve(undefined),
};

/** The editor's thumbnail cache, for every block it draws. */
export const ThumbnailsContext = createContext<Thumbnails>(NO_THUMBNAILS);

/** A picture file's address for a thumbnail: undefined until it is read, so the editor never waits for it. */
export function useThumbnail(asset: ProjectAsset): string | undefined {
  const thumbnails = useContext(ThumbnailsContext);
  const [address, setAddress] = useState(() => thumbnails.readyAddress(asset));
  useEffect(() => {
    let isCurrent = true;
    void thumbnails.loadAddress(asset).then((loaded) => {
      if (isCurrent) setAddress(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, [thumbnails, asset]);
  return address;
}
