import type { ReactNode } from 'react';
import { ToolNumberBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Ratio } from './stairs';
import { readRatioNumber } from './stairs';

type RatioBoxProps = {
  label: string;
  value: number;
  setValue: (value: number) => void;
};

function RatioBox({ label, value, setValue }: RatioBoxProps): ReactNode {
  return (
    <ToolNumberBox label={label} min={1} value={value} read={readRatioNumber} onPick={setValue} />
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
          label={api.text.find('ratioTop')}
          value={ratio.top}
          setValue={(top) => {
            setRatio({ ...ratio, top });
          }}
        />
        <span aria-hidden="true">{api.text.find('over')}</span>
        <RatioBox
          label={api.text.find('ratioBottom')}
          value={ratio.bottom}
          setValue={(bottom) => {
            setRatio({ ...ratio, bottom });
          }}
        />
      </span>
    </div>
  );
}
