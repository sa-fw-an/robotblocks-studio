import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { fractionToNumber } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../../music/services';

const MILLISECONDS_PER_MINUTE = 60_000;
const QUARTERS_PER_WHOLE_NOTE = 4;
const MOST_LIGHTS = 12;

/** One light for each beat of the bar, lit in turn at the tempo. It makes no sound, as the microphone would hear it. */
export function BeatLights({ api, bpm }: { api: PluginApi; bpm: number }): ReactNode {
  const { meter } = api.services.get<MusicSettingsService>('music.settings').startingMusic();
  const quarters = fractionToNumber(meter.beatValue) * QUARTERS_PER_WHOLE_NOTE;
  const beatMilliseconds = (MILLISECONDS_PER_MINUTE / bpm) * quarters;
  const count = Math.min(MOST_LIGHTS, Math.max(1, Math.round(meter.beatsPerBar)));
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function light() {
      setBeat(Math.floor((performance.now() - startedAt) / beatMilliseconds));
      frame = requestAnimationFrame(light);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [beatMilliseconds]);
  return (
    <div className="hum-lights" aria-hidden="true">
      {Array.from({ length: count }, (_unused, index) => (
        <span key={index} className="hum-light" data-lit={index === beat % count || undefined} />
      ))}
    </div>
  );
}
