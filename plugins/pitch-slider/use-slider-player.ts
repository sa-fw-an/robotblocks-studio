import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { playSteps } from './slider-blocks';

/** Plays the sliders' frequencies one after another as a preview, and says which slider sounds now. */
export function useSliderPlayer(api: PluginApi) {
  const [soundingIndex, setSoundingIndex] = useState<number | undefined>(undefined);
  // Stops the preview playing now; stopping one that already ended does nothing.
  const stopPlaying = useRef<() => void>(() => undefined);
  useEffect(
    () => () => {
      stopPlaying.current();
    },
    [],
  );
  const stop = () => {
    stopPlaying.current();
  };

  const play = (frequencies: readonly number[]) => {
    stop();
    stopPlaying.current = api.services
      .get<SoundService>('sound')
      .playPreview(playSteps(api, frequencies), setSoundingIndex);
  };

  return { isPlaying: soundingIndex !== undefined, soundingIndex, play, stop };
}
