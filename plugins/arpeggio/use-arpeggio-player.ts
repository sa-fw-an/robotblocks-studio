import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { Sound } from './marks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'arpeggio';
const PREVIEW_VOLUME = 50;
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
// The tempo counts quarter notes a minute (07 §7).
const BEATS_PER_WHOLE_NOTE = 4;

// How many seconds this many whole notes last at the project's tempo.
function secondsOf(api: PluginApi, wholeNotes: number): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return (wholeNotes * BEATS_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / tempo;
}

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
