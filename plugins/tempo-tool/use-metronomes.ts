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

/** While playing, gives the milliseconds since Play on every screen frame, and clicks each metronome on its beats. A preview, so page time is fine. */
export function useMetronomes(
  api: PluginApi,
  metronomes: readonly Metronome[],
  isPlaying: boolean,
): number {
  const [elapsed, setElapsed] = useState(0);
  const metronomesNow = useRef(metronomes);
  metronomesNow.current = metronomes;
  useEffect(() => {
    if (!isPlaying) return;
    const start = performance.now();
    const lastBeats = new Map<number, number>();
    let frame = 0;
    const showFrame = (now: number) => {
      const gone = now - start;
      metronomesNow.current.forEach(({ bpm }, index) => {
        const beat = Math.floor(beatsGoneBy(gone, bpm));
        if (beat === lastBeats.get(index)) return;
        lastBeats.set(index, beat);
        playClick(api);
      });
      setElapsed(gone);
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, isPlaying]);
  return elapsed;
}
