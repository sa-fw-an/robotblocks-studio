import { useState } from 'react';
import { useToolPlayer } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { PreviewStep, SoundService } from '../sound/services';

/** What plays: the sliders in turn, or the recording. */
type Playing = 'sliders' | 'recording';

/** Plays steps one after another as a preview, and says what plays and which slider sounds now. */
export function useSliderPlayer(api: PluginApi) {
  const player = useToolPlayer();
  const [started, setStarted] = useState<Playing>();
  const playing = player.isPlaying ? started : undefined;
  const play = (what: Playing, steps: readonly PreviewStep[]) => {
    setStarted(what);
    const sound = api.services.get<SoundService>('sound');
    player.play((showStep) => sound.playPreview(steps, showStep));
  };
  return {
    playing,
    soundingSlider: playing === 'sliders' ? player.step : undefined,
    play,
    stop: player.stop,
  };
}

export type SliderPlayer = ReturnType<typeof useSliderPlayer>;
