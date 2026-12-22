import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { PreviewStep, SoundService } from '../sound/services';

/** What is playing, the sliders in turn or the recording, and which step of it sounds now. */
type Playing = { what: 'sliders' | 'recording'; step: number };

/** Plays steps one after another as a preview, and says which one sounds now. */
export function useSliderPlayer(api: PluginApi) {
  const [playing, setPlaying] = useState<Playing>();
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
  const play = (what: Playing['what'], steps: readonly PreviewStep[]) => {
    stop();
    const sound = api.services.get<SoundService>('sound');
    stopPlaying.current = sound.playPreview(steps, (step) => {
      setPlaying(step === undefined ? undefined : { what, step });
    });
  };
  return { playing, play, stop };
}

export type SliderPlayer = ReturnType<typeof useSliderPlayer>;
