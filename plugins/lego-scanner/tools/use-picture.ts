import { useState } from 'react';
import { readFileAsUrl, readPicture } from '../read-picture';
import type { Picture } from '../scan-picture';

/** The picture under the grid: where it is shown from, and its pixels for scanning again. */
export type ShownPicture = { url: string; pixels: Picture };

/** Hands a new picture's pixels on to be scanned, and says how it went by a text key. */
type PictureHandlers = { scan: (pixels: Picture) => void; say: (key: string) => void };

/** The picture under the grid, from a chosen file or a frame kept from the live camera. */
export function usePicture({ scan, say }: PictureHandlers) {
  const [picture, setPicture] = useState<ShownPicture | undefined>(undefined);

  const showPicture = async (url: string) => {
    const pixels = await readPicture(url).catch(() => undefined);
    if (pixels === undefined) {
      say('notAPicture');
      return;
    }
    setPicture({ url, pixels });
    scan(pixels);
    say('scanned');
  };

  return {
    picture,
    showFile: async (file: File) => {
      const url = await readFileAsUrl(file).catch(() => undefined);
      if (url === undefined) say('notAPicture');
      else await showPicture(url);
    },
    // A captured frame is already scanned, so it is only kept.
    keepPicture: setPicture,
  };
}
