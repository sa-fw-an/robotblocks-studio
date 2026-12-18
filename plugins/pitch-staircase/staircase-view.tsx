import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { RatioBoxes } from './ratio-boxes';
import { StairRow } from './stair-row';
import { moreActions, otherActions, playScaleAction } from './staircase-actions';
import './pitch-staircase.css';
import type { Staircase } from './use-staircase';
import { useStaircase } from './use-staircase';

// The words at the foot: a refused stair is a problem; else that the action is made, or how many stairs and what a click adds.
function statusWords(api: PluginApi, staircase: Staircase): string {
  if (staircase.isOutOfRange) return api.text.find('outOfRange');
  if (staircase.isMade) return api.text.find('made');
  const { ratio, stairs } = staircase;
  return api.text
    .find('status')
    .replace('{count}', String(stairs.length))
    .replace('{ratio}', `${String(ratio.top)}/${String(ratio.bottom)}`);
}

function StairList({ api, staircase }: { api: PluginApi; staircase: Staircase }): ReactNode {
  const { stairs, player } = staircase;
  const hertz = stairs.map((stair) => stair.hz);
  return (
    <ol aria-label={api.text.find('stairs')} className="pitch-staircase-stairs">
      {stairs.map((stair, place) => (
        <StairRow
          key={stair.hz}
          api={api}
          stair={stair}
          lowestHz={hertz.at(-1) ?? stair.hz}
          ratio={staircase.ratio}
          isSounding={player.sounding.includes(place)}
          play={() => {
            player.play('stair', [[place]], hertz);
          }}
          addFrom={() => {
            staircase.addFrom(stair);
          }}
        />
      ))}
    </ol>
  );
}

/** The Pitch Staircase: stairs of frequencies made by ratios, to hear and save as an action. */
export function StaircaseView(props: ToolProps): ReactNode {
  const { api } = props;
  const staircase = useStaircase(props);
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playScaleAction(api, staircase)}
        others={otherActions(props, staircase)}
        more={{ label: api.text.find('more'), items: moreActions(api, staircase) }}
      />
      <div className="rbs-tool-recipe-body pitch-staircase-body">
        <RatioBoxes api={api} ratio={staircase.ratio} setRatio={staircase.setRatio} />
        <StairList api={api} staircase={staircase} />
      </div>
      <ToolStatusLine words={statusWords(api, staircase)} isProblem={staircase.isOutOfRange} />
    </div>
  );
}
