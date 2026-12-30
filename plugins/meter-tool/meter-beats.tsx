import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { toggleStrongBeat } from './meter-model';
import type { ToolMeter } from './meter-model';

/** The time signature the meter makes: 2 beats of 3/8 read as 6 over 8. */
export function timeSignature(meter: ToolMeter): { top: number; bottom: number } {
  return { top: meter.beats * meter.beatValue.top, bottom: meter.beatValue.bottom };
}

/** The meter as a time signature, one number over the other, the way a score writes it. */
export function MeterSign({ meter }: { meter: ToolMeter }): ReactNode {
  const { top, bottom } = timeSignature(meter);
  return (
    <div className="meter-tool-sign" aria-hidden="true">
      <span>{top}</span>
      <span>{bottom}</span>
    </div>
  );
}

type BeatsProps = {
  api: PluginApi;
  meter: ToolMeter;
  change: (meter: ToolMeter) => void;
  playingBeat: number | undefined;
};

/** One tile per beat in the bar: pressing one makes it strong or weak, and the one sounding now is outlined. */
export function BeatButtons({ api, meter, change, playingBeat }: BeatsProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const beats = Array.from({ length: meter.beats }, (_unused, index) => index + 1);
  return (
    <div
      role="group"
      aria-label={find('strongBeats')}
      className="meter-tool-beats"
      data-beats={meter.beats}
      dir="ltr"
    >
      {beats.map((beat) => {
        const isStrong = meter.strongBeats.includes(beat);
        return (
          <button
            key={beat}
            type="button"
            className="meter-tool-beat"
            aria-pressed={isStrong}
            aria-label={find('beat').replace('{number}', String(beat))}
            data-playing={beat === playingBeat || undefined}
            onClick={() => {
              change(toggleStrongBeat(meter, beat));
            }}
          >
            <b>{beat}</b>
            <small aria-hidden="true">{find(isStrong ? 'strong' : 'weak')}</small>
          </button>
        );
      })}
    </div>
  );
}
