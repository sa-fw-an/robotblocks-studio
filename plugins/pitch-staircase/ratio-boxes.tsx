import type { ReactNode } from 'react';
import { useEnterKeys } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Ratio } from './stairs';
import { readRatioNumber } from './stairs';

type RatioBoxProps = {
  api: PluginApi;
  label: string;
  value: number;
  setValue: (value: number) => void;
};

// The number counts when the box is left or Enter is pressed; one that isn't above 0 keeps the ratio as it was.
function RatioBox({ api, label, value, setValue }: RatioBoxProps): ReactNode {
  const takeTyped = (box: HTMLInputElement) => {
    const typed = readRatioNumber(box.value, value);
    box.value = String(typed);
    setValue(typed);
  };
  const enterKeys = useEnterKeys((event) => {
    takeTyped(event.currentTarget);
  });
  return (
    <input
      type="number"
      min={1}
      step={1}
      aria-label={api.text.find(label)}
      defaultValue={value}
      onBlur={(event) => {
        takeTyped(event.currentTarget);
      }}
      {...enterKeys}
    />
  );
}

type RatioBoxesProps = { api: PluginApi; ratio: Ratio; setRatio: (ratio: Ratio) => void };

/** The two numbers of the ratio a click on a stair adds, like 3 over 2. */
export function RatioBoxes({ api, ratio, setRatio }: RatioBoxesProps): ReactNode {
  return (
    <div role="group" aria-label={api.text.find('ratio')} className="pitch-staircase-ratio">
      <span aria-hidden="true">{api.text.find('ratio')}</span>
      <span className="pitch-staircase-numbers" dir="ltr">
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
    </div>
  );
}
