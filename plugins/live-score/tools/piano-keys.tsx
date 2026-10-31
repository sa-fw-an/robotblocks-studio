import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { isBlackKey, keyName, keyY, rollHeight, rollKeys, ROW_PIXELS } from '../piano-roll-plan';
import type { PianoRollPlan } from '../piano-roll-plan';
import { NAME_WIDTH } from './staff-name';
import { runTimeNow } from './use-playhead';

const KEY_WIDTH = 32;
const BLACK_KEY_WIDTH = 20;
const NAME_GAP = 4;

// The keys sounding now, as text like "60 64", so the keyboard draws again only when they change.
function soundingKeys(roll: PianoRollPlan, now: number): string {
  return roll.bars
    .filter(({ note }) => note.start <= now && now < note.start + note.length)
    .map(({ nearestKey }) => nearestKey)
    .join(' ');
}

/** The keys of a roll sounding now, read on every screen frame while the program runs. */
function useSoundingKeys(api: PluginApi, roll: PianoRollPlan): Set<number> {
  const [sounding, setSounding] = useState('');
  useEffect(() => {
    let frame = 0;
    const showFrame = () => {
      if (api.engine.status() === 'running') setSounding(soundingKeys(roll, runTimeNow(api)));
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, roll]);
  return new Set(
    sounding
      .split(' ')
      .filter((key) => key !== '')
      .map(Number),
  );
}

/** The piano keyboard on a roll's left, each row named, with the keys sounding now in the theme's accent. */
export function PianoKeys({ api, roll }: { api: PluginApi; roll: PianoRollPlan }) {
  const sounding = useSoundingKeys(api, roll);
  const keysX = NAME_WIDTH - KEY_WIDTH;
  return (
    <svg className="live-score-keys" width={NAME_WIDTH} height={rollHeight(roll)} aria-hidden>
      {rollKeys(roll).map((key) => {
        const isBlack = isBlackKey(key);
        const classes = [
          'live-score-key',
          isBlack ? 'is-black' : '',
          sounding.has(key) ? 'is-sounding' : '',
        ];
        const top = keyY(roll, key) - ROW_PIXELS / 2;
        return (
          <g key={key}>
            <rect
              className={classes.join(' ').trim()}
              x={keysX}
              y={top}
              width={isBlack ? BLACK_KEY_WIDTH : KEY_WIDTH}
              height={ROW_PIXELS}
            />
            <text
              className="live-score-key-name"
              x={keysX - NAME_GAP}
              y={keyY(roll, key)}
              dominantBaseline="central"
            >
              {keyName(key)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
