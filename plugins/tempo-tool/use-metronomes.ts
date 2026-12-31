import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundClockService, SoundService } from '../sound/services';
import { CLICK_INSTRUMENT, makeClickPlayer } from './click-player';
import type { Metronome } from './tempo-blocks';

const MILLISECONDS_PER_SECOND = 1000;

/** While playing, gives the beats each metronome has played on every screen frame, and clicks on each beat. */
export function useMetronomes(
  api: PluginApi,
  metronomes: readonly Metronome[],
  isPlaying: boolean,
): readonly number[] {
  const [beatsPlayed, setBeatsPlayed] = useState<readonly number[]>([]);
  const metronomesNow = useRef(metronomes);
  metronomesNow.current = metronomes;
  useEffect(() => {
    if (!isPlaying) return;
    // A synth has no files, so it is ready at once.
    void api.services.get<SoundService>('sound').load([CLICK_INSTRUMENT]);
    const clock = api.services.get<SoundClockService>('sound.clock');
    const pageTime = () => performance.now() / MILLISECONDS_PER_SECOND;
    const player = makeClickPlayer(clock, pageTime());
    let frame = 0;
    const showFrame = () => {
      setBeatsPlayed(player.moveTo(pageTime(), metronomesNow.current));
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
      player.stop();
    };
  }, [api, isPlaying]);
  return beatsPlayed;
}
