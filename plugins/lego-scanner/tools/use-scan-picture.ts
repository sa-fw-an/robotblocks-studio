import { useMemo, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Picture } from '../scan-picture';
import { keepZoomInRange, zoomPicture } from '../zoom-picture';
import type { useGrid } from './use-grid';
import { useLiveCamera } from './use-live-camera';
import { usePicture } from './use-picture';

// A new picture from a file starts at its full size.
const FULL_SIZE = 100;

type Grid = ReturnType<typeof useGrid>;

/** What the grid lies over, a chosen picture or the live camera, and its zoom. `seen` is the pixels as the board shows them. */
export function useScanPicture(api: PluginApi, grid: Grid, say: (key: string) => void) {
  const [zoom, setZoom] = useState(FULL_SIZE);
  const live = useLiveCamera(api, {
    scanFrame: (pixels) => {
      grid.rescan(zoomPicture(pixels, zoom));
    },
    say,
  });
  const shown = usePicture({
    scan: (pixels) => {
      setZoom(FULL_SIZE);
      grid.scan(pixels);
    },
    say,
  });
  const pixels: Picture | undefined = live.isLive ? live.frame : shown.picture?.pixels;
  const seen = useMemo(() => pixels && zoomPicture(pixels, zoom), [pixels, zoom]);

  return {
    picture: shown.picture,
    live,
    seen,
    zoom,
    changeZoom: (wanted: number) => {
      const kept = keepZoomInRange(wanted);
      setZoom(kept);
      if (pixels !== undefined) grid.rescan(zoomPicture(pixels, kept));
    },
    // A chosen file takes the live camera's place.
    showFile: (file: File) => {
      live.stop();
      return shown.showFile(file);
    },
    capture: () => {
      const picture = live.capture();
      if (picture === undefined) return;
      shown.keepPicture(picture);
      grid.rescan(zoomPicture(picture.pixels, zoom));
      say('captured');
    },
  };
}
