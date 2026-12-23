import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { Matrix } from './matrix-model';
import { rowSteps } from './matrix-sounds';

function soundOf(api: PluginApi): SoundService {
  return api.services.get<SoundService>('sound');
}

/** Plays a row's pitch, then its drum a moment later, as clicking a cell does. A row with no drum stays quiet. */
export function playRow(api: PluginApi, matrix: Matrix, row: number): void {
  soundOf(api).playPreview(rowSteps(api, matrix, row), () => undefined);
}

/** Play goes down the rows, a second each, as a preview on the sound clock. Gives the row playing now. */
export function useMatrixPlayer(api: PluginApi, matrix: Matrix) {
  const [playingRow, setPlayingRow] = useState<number | undefined>(undefined);
  // The stop of the preview playing now. Stopping one that ended does nothing.
  const stopPreview = useRef<() => void>(() => undefined);
  const play = () => {
    stopPreview.current();
    const stepsByRow = matrix.pitches.map((_pitch, row) => rowSteps(api, matrix, row));
    const steps = stepsByRow.flat();
    // A row with both a pitch and a drum is two steps; a quiet row is one.
    const rowOfStep = stepsByRow.flatMap((stepsOfRow, row) => stepsOfRow.map(() => row));
    stopPreview.current = soundOf(api).playPreview(steps, (step) => {
      setPlayingRow(step === undefined ? undefined : rowOfStep[step]);
    });
  };
  const stop = () => {
    stopPreview.current();
  };
  useEffect(() => stop, []);
  return {
    playingRow,
    togglePlay: () => {
      if (playingRow === undefined) play();
      else stop();
    },
  };
}
