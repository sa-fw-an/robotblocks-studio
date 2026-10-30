import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { playAllSteps } from './play-steps';

/** Play all: the step sounding now (-1 for none), whether it plays, and a press that starts or stops it. */
export function usePlayAll(
  api: PluginApi,
  steps: { baseHz: number; ratios: readonly number[]; octaveRatio: number },
) {
  const [soundingStep, setSoundingStep] = useState(-1);
  const stopPlaying = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopPlaying.current?.(), []);
  return {
    soundingStep,
    isPlaying: soundingStep !== -1,
    togglePlay: () => {
      if (stopPlaying.current !== undefined) {
        stopPlaying.current();
        return;
      }
      stopPlaying.current = playAllSteps(api, steps, (step) => {
        if (step === -1) stopPlaying.current = undefined;
        setSoundingStep(step);
      });
    },
  };
}
