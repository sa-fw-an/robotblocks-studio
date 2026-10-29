import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import type { Grid } from '../grid';
import { playGrid } from '../playback';
import type { Playing } from '../playback';

/** The grid's preview, at the project's tempo: which column sounds now, and Play and Stop. Closing the window stops it. */
export function usePreview(sound: SoundService, tempo: MusicTempoService) {
  const [playingColumn, setPlayingColumn] = useState<number | undefined>(undefined);
  const playing = useRef<Playing | undefined>(undefined);

  const stop = useCallback(() => {
    playing.current?.stop();
    playing.current = undefined;
  }, []);

  const play = useCallback(
    (grid: Grid) => {
      stop();
      playing.current = playGrid(grid, sound, tempo.projectTempo(), setPlayingColumn);
    },
    [sound, tempo, stop],
  );

  useEffect(() => stop, [stop]);

  return { playingColumn, isPlaying: playingColumn !== undefined, play, stop };
}
