import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { Metronome } from './tempo-blocks';
import { beatsGoneBy } from './tempo-model';

// A short high synth note ticks, so the tool works without the drums plugin.
const CLICK_HZ = 1760;
const CLICK_SECONDS = 0.05;
const CLICK_VOLUME = 40;
const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'tempo-tool';

function playClick(api: PluginApi): void {
  api.services.get<SoundService>('sound').playNow({
    channel: CLICK_CHANNEL,
    instrument: CLICK_INSTRUMENT,
    hz: CLICK_HZ,
    length: CLICK_SECONDS,
    volume: CLICK_VOLUME,
  });
}

/** While playing, gives the beats each metronome has played on every screen frame, and clicks on each beat. A preview, so page time is fine. */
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
    let lastFrame = performance.now();
    let counts: readonly number[] = [];
    let frame = 0;
    const showFrame = (now: number) => {
      const gone = now - lastFrame;
      lastFrame = now;
      // Each frame adds its own beats, so a changed tempo counts only from now on.
      counts = metronomesNow.current.map(({ bpm }, index) => {
        const before = counts[index];
        const count = before === undefined ? 0 : before + beatsGoneBy(gone, bpm);
        if (before === undefined || Math.floor(count) > Math.floor(before)) playClick(api);
        return count;
      });
      setBeatsPlayed(counts);
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, isPlaying]);
  return beatsPlayed;
}
