import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { playRulers } from '../playback';
import type { Playing } from '../playback';
import type { Ruler } from '../rulers';

/** The rulers' preview, at the project's tempo: which piece of each ruler sounds now, and Play and Stop. Closing the window stops it. */
export function useRulerPreview(sound: SoundService, tempo: MusicTempoService) {
  // The piece that sounds now, by ruler number. A ruler that is silent has no entry.
  const [lit, setLit] = useState<ReadonlyMap<number, number>>(new Map());
  const playing = useRef<Playing | undefined>(undefined);

  const showPiece = useCallback((ruler: number, piece: number | undefined) => {
    setLit((old) => {
      const next = new Map(old);
      if (piece === undefined) next.delete(ruler);
      else next.set(ruler, piece);
      return next;
    });
  }, []);

  const stop = useCallback(() => {
    playing.current?.stop();
    playing.current = undefined;
  }, []);

  const play = useCallback(
    (rulers: { index: number; ruler: Ruler }[]) => {
      stop();
      playing.current = playRulers(sound, tempo.projectTempo(), rulers, showPiece);
    },
    [sound, tempo, showPiece, stop],
  );

  useEffect(() => stop, [stop]);

  return { lit, isPlaying: lit.size > 0, play, stop };
}
