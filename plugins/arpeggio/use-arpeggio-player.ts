import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { secondsOf } from './arpeggio-blocks';
import type { Sound } from './marks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'arpeggio';
const PREVIEW_VOLUME = 50;
const MILLISECONDS_PER_SECOND = 1000;

/** Plays a sound now, unless it is a rest. */
export function playSound(api: PluginApi, sound: Sound): void {
  if (sound.hz === undefined) return;
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: sound.hz,
    length: secondsOf(api, sound.wholeNotes),
    volume: PREVIEW_VOLUME,
  });
}

/** Plays the sounds one after another with page timers (a preview, not program time) and says which is sounding. */
export function useArpeggioPlayer(api: PluginApi) {
  const [soundingIndex, setSoundingIndex] = useState<number | undefined>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stop = () => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
    setSoundingIndex(undefined);
  };
  useEffect(() => stop, []);

  const play = (sounds: readonly Sound[]) => {
    stop();
    let startSeconds = 0;
    sounds.forEach((sound, index) => {
      const begin = () => {
        playSound(api, sound);
        setSoundingIndex(index);
      };
      if (index === 0) begin();
      else timers.current.push(setTimeout(begin, startSeconds * MILLISECONDS_PER_SECOND));
      startSeconds += secondsOf(api, sound.wholeNotes);
    });
    timers.current.push(setTimeout(stop, startSeconds * MILLISECONDS_PER_SECOND));
  };

  return { isPlaying: soundingIndex !== undefined, soundingIndex, play, stop };
}
