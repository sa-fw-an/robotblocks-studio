import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Ratio } from './stairs';
import { readRatioNumber } from './stairs';

type RatioBoxProps = {
  api: PluginApi;
  label: string;
  value: number;
  setValue: (value: number) => void;
};

// A number that isn't a whole number above 0 keeps the ratio as it was, so clearing the box to type 12 is fine. Leaving the box shows the number in use.
function RatioBox({ api, label, value, setValue }: RatioBoxProps): ReactNode {
  return (
    <input
      type="number"
      min={1}
      step={1}
      aria-label={api.text.find(label)}
      defaultValue={value}
      onChange={(event) => {
        setValue(readRatioNumber(event.target.value, value));
      }}
      onBlur={(event) => {
        event.currentTarget.value = String(value);
      }}
    />
  );
}

type RatioBoxesProps = { api: PluginApi; ratio: Ratio; setRatio: (ratio: Ratio) => void };

/** The two numbers of the ratio a click on a stair adds, like 3 over 2. */
export function RatioBoxes({ api, ratio, setRatio }: RatioBoxesProps): ReactNode {
  return (
    <div role="group" aria-label={api.text.find('ratio')} className="pitch-staircase-ratio">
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
    </div>
  );
}
