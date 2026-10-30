import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Ratio } from './stairs';
import { readRatioNumber } from './stairs';
import type { Staircase } from './use-staircase';
import type { Playing } from './use-stair-player';
import { chordSteps, scaleSteps } from './use-stair-player';

const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
const NUMBER_STYLE: CSSProperties = { width: '4.5em' };

type RatioBoxProps = {
  api: PluginApi;
  label: string;
  value: number;
  setValue: (value: number) => void;
};

// A number that isn't a whole number above 0 keeps the ratio as it was, so clearing the box to type 12 is fine.
function RatioBox({ api, label, value, setValue }: RatioBoxProps): ReactNode {
  return (
    <input
      type="number"
      min={1}
      step={1}
      aria-label={api.text.find(label)}
      defaultValue={value}
      style={NUMBER_STYLE}
      onChange={(event) => {
        setValue(readRatioNumber(event.target.value, value));
      }}
    />
  );
}

function RatioBoxes({
  api,
  ratio,
  setRatio,
}: {
  api: PluginApi;
  ratio: Ratio;
  setRatio: (ratio: Ratio) => void;
}) {
  return (
    <span role="group" aria-label={api.text.find('ratio')} style={ROW_STYLE}>
      <span aria-hidden="true">{api.text.find('ratio')}</span>
      <RatioBox
        api={api}
        label="ratioTop"
        value={ratio.top}
        setValue={(top) => {
          setRatio({ ...ratio, top });
        }}
      />
      <span aria-hidden="true">{api.text.find('over')}</span>
      <RatioBox
        api={api}
        label="ratioBottom"
        value={ratio.bottom}
        setValue={(bottom) => {
          setRatio({ ...ratio, bottom });
        }}
      />
    </span>
  );
}

type ToolbarProps = { api: PluginApi; staircase: Staircase; save: () => void };

// Each play button stops its own play when pressed again.
function PlayButtons({ api, staircase }: Omit<ToolbarProps, 'save'>): ReactNode {
  const { player, stairs } = staircase;
  const hertz = stairs.map((stair) => stair.hz);
  const playOrStop = (kind: Playing, steps: number[][]) => {
    if (player.playing === kind) player.stop();
    else player.play(kind, steps, hertz);
  };
  return (
    <>
      <button
        type="button"
        aria-pressed={player.playing === 'chord'}
        onClick={() => {
          playOrStop('chord', chordSteps(stairs.length));
        }}
      >
        {api.text.find('playChord')}
      </button>
      <button
        type="button"
        aria-pressed={player.playing === 'scale'}
        onClick={() => {
          playOrStop('scale', scaleSteps(stairs.length));
        }}
      >
        {api.text.find('playScale')}
      </button>
    </>
  );
}

/** Play the chord, play up and down, the ratio a click adds, Undo, Clear and Save as action, as v3's toolbar. */
export function StaircaseToolbar({ api, staircase, save }: ToolbarProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
      <PlayButtons api={api} staircase={staircase} />
      <RatioBoxes api={api} ratio={staircase.ratio} setRatio={staircase.setRatio} />
      <button
        type="button"
        disabled={staircase.addedCount === 0}
        onClick={() => {
          staircase.takeBack(1);
        }}
      >
        {api.text.find('undo')}
      </button>
      <button
        type="button"
        disabled={staircase.addedCount === 0}
        onClick={() => {
          staircase.takeBack(staircase.addedCount);
        }}
      >
        {api.text.find('clear')}
      </button>
      <button type="button" onClick={save}>
        {api.text.find('save')}
      </button>
    </div>
  );
}
