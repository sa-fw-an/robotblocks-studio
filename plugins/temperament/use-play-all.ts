import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { playAllSteps } from './play-steps';

/** Play all: the step sounding now, whether it plays, and a press that starts or stops it. */
export function usePlayAll(
  api: PluginApi,
  steps: { baseHz: number; ratios: readonly number[]; octaveRatio: number },
) {
  const [soundingStep, setSoundingStep] = useState<number | undefined>(undefined);
  // The stop of the preview playing now. Stopping one that ended does nothing.
  const stopPlaying = useRef<() => void>(() => undefined);
  useEffect(
    () => () => {
      stopPlaying.current();
    },
    [],
  );
  const isPlaying = soundingStep !== undefined;
  return {
    soundingStep,
    isPlaying,
    togglePlay: () => {
      // The first step sounds a moment after the press, so a second press before it starts again.
      stopPlaying.current();
      if (!isPlaying) stopPlaying.current = playAllSteps(api, steps, setSoundingStep);
    },
  };
}
