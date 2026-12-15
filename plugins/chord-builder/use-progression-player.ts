import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { chordStep } from './chord-sounds';
import type { Progression } from './progression';

/** Playing the progression as a preview on the sound clock: the beat sounding now, and a play and a stop. */
export function useProgressionPlayer(api: PluginApi) {
  const [soundingBeat, setSoundingBeat] = useState<number | undefined>(undefined);
  // The stop of the preview playing now. Stopping one that ended does nothing.
  const stopPlaying = useRef<() => void>(() => undefined);
  const stop = () => {
    stopPlaying.current();
  };
  useEffect(() => stop, []);
  return {
    isPlaying: soundingBeat !== undefined,
    soundingBeat,
    play: ({ key, beats }: Progression) => {
      stop();
      // An empty beat plays nothing, but still takes its beat.
      const steps = beats.map((chord) => chordStep(api, key, chord));
      stopPlaying.current = api.services
        .get<SoundService>('sound')
        .playPreview(steps, setSoundingBeat);
    },
    stop,
  };
}
