import { useCallback, useEffect, useRef, useState } from 'react';
import type { SoundService } from '../../sound/services';
import type { Grid } from '../grid';
import { playGrid } from '../playback';
import type { Playing } from '../playback';

/** The grid's preview: which column sounds now, and Play and Stop. Closing the window stops it. */
export function usePreview(sound: SoundService) {
  const [playingColumn, setPlayingColumn] = useState<number | undefined>(undefined);
  const playing = useRef<Playing | undefined>(undefined);

  const stop = useCallback(() => {
    playing.current?.stop();
    playing.current = undefined;
  }, []);

  const play = useCallback(
    (grid: Grid) => {
      stop();
      playing.current = playGrid(grid, sound, setPlayingColumn);
    },
    [sound, stop],
  );

  useEffect(() => stop, [stop]);

  return { playingColumn, isPlaying: playingColumn !== undefined, play, stop };
}
