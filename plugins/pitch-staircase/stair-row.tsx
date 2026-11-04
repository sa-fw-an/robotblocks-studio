import { useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import { nearestSemitones } from './stair-pitch';
import type { Ratio, Stair } from './stairs';

const ROW_STYLE: CSSProperties = { display: 'flex', gap: 8, alignItems: 'stretch' };
// A higher stair is shorter, as a string that sounds higher is shorter; the shortest still fits its words.
const SHORTEST_PERCENT = 30;
const FULL_PERCENT = 100;

type StairRowProps = {
  api: PluginApi;
  stair: Stair;
  lowestHz: number;
  ratio: Ratio;
  isSounding: boolean;
  play: () => void;
  addFrom: () => void;
};

// The tool window gives buttons their look (tool-windows.css); a sounding stair is tinted with the accent.
function stairStyle(widthPercent: number, isSounding: boolean): CSSProperties {
  const style: CSSProperties = { width: `${String(widthPercent)}%`, textAlign: 'start' };
  if (!isSounding) return style;
  return {
    ...style,
    borderColor: 'var(--ui-accent)',
    background: 'color-mix(in srgb, var(--ui-accent) 24%, var(--ui-panel))',
  };
}

/** One stair: a button that plays it, and the stair itself, which adds a new stair the ratio away. */
export function StairRow(props: StairRowProps): ReactNode {
  const { api, stair, ratio } = props;
  // Named as a saved stair is written: spelled for the project's key, in the person's pitch names.
  // The name changes as soon as the project's key does.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  const pitch = musicKey.pitchWordsInProjectKey(nearestSemitones(stair.hz).semitones);
  const facts = api.text
    .find('stair')
    .replace('{hertz}', stair.hz.toFixed(2))
    .replace('{pitch}', pitch)
    .replace('{ratio}', `${String(stair.top)}/${String(stair.bottom)}`);
  const addWords = api.text
    .find('addStair')
    .replace('{ratio}', `${String(ratio.top)}/${String(ratio.bottom)}`);
  const widthPercent = Math.max(SHORTEST_PERCENT, (FULL_PERCENT * props.lowestHz) / stair.hz);
  return (
    <li style={ROW_STYLE}>
      <button
        type="button"
        aria-label={api.text.find('playStair').replace('{pitch}', pitch)}
        onClick={props.play}
      >
        {api.text.find('play')}
      </button>
      <button
        type="button"
        aria-label={`${facts}. ${addWords}`}
        style={stairStyle(widthPercent, props.isSounding)}
        onClick={props.addFrom}
      >
        {facts}
      </button>
    </li>
  );
}
