import { useToolPlayer } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { playAllSteps } from './play-steps';

/** Play all: the step sounding now, whether it plays, and a press that starts or stops it. */
export function usePlayAll(
  api: PluginApi,
  steps: { baseHz: number; ratios: readonly number[]; octaveRatio: number },
) {
  const player = useToolPlayer();
  return {
    soundingStep: player.step,
    isPlaying: player.isPlaying,
    togglePlay: () => {
      if (player.isPlaying) player.stop();
      else player.play((showStep) => playAllSteps(api, steps, showStep));
    },
  };
}
