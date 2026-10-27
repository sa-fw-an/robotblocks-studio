import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Matrix } from './matrix-model';
import { playDrum, playPitch } from './matrix-sounds';

// v3 gives each row a second, and plays the drum a quarter of a second after the pitch (pitchdrummatrix.js).
const ROW_MILLISECONDS = 1000;
const DRUM_AFTER_MILLISECONDS = 250;

/** Plays a row's pitch, then its drum a moment later, as clicking a cell does in v3. A row with no drum stays quiet. */
export function playRow(api: PluginApi, matrix: Matrix, row: number): () => void {
  const pitch = matrix.pitches[row];
  const drum = matrix.drumOfRow[row];
  if (pitch === undefined || drum === undefined) return () => undefined;
  playPitch(api, pitch);
  const timer = setTimeout(() => {
    playDrum(api, drum);
  }, DRUM_AFTER_MILLISECONDS);
  return () => {
    clearTimeout(timer);
  };
}

/** Play goes down the rows, a second each, on page timers (a preview, not program time). Gives the row playing now. */
export function useMatrixPlayer(api: PluginApi, matrix: Matrix) {
  const [playingRow, setPlayingRow] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (playingRow === undefined) return;
    const stopRow = playRow(api, matrix, playingRow);
    const isLastRow = playingRow + 1 >= matrix.pitches.length;
    const timer = setTimeout(() => {
      setPlayingRow(isLastRow ? undefined : playingRow + 1);
    }, ROW_MILLISECONDS);
    return () => {
      stopRow();
      clearTimeout(timer);
    };
  }, [api, matrix, playingRow]);
  return {
    playingRow,
    togglePlay: () => {
      setPlayingRow(playingRow === undefined ? 0 : undefined);
    },
  };
}
