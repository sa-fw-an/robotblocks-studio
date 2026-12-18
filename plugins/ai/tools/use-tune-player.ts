import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { readTune } from '../tune-song';
import { tuneInstruments, tuneSteps } from '../tune-preview';

/** Plays a tune the AI made, before it is in the project, and knows which tune plays now. */
export function useTunePlayer(api: PluginApi) {
  const sound = api.services.find<SoundService>('sound');
  const [playing, setPlaying] = useState<string>();
  // The tune asked for last, so one that finishes loading after Stop, or after another tune, stays quiet.
  const wanted = useRef<string>(undefined);
  const stopPreview = useRef<() => void>(() => undefined);

  const stop = () => {
    wanted.current = undefined;
    stopPreview.current();
    setPlaying(undefined);
  };
  useEffect(() => stop, []);

  /** Plays the tune, or stops it when it plays now. Gives the words of a problem, if the tune can't be read. */
  const toggle = (abc: string): string | undefined => {
    const isPlaying = playing === abc;
    stop();
    if (isPlaying || sound === undefined) return undefined;
    const read = readTune(api, abc);
    if ('words' in read) return read.words;
    wanted.current = abc;
    setPlaying(abc);
    void sound.load(tuneInstruments(read.song)).then(() => {
      if (wanted.current !== abc) return;
      stopPreview.current = sound.playPreview(tuneSteps(read.song), (step) => {
        if (step === undefined && wanted.current === abc) stop();
      });
    });
    return undefined;
  };
  return { canPlay: sound !== undefined, playing, toggle };
}
