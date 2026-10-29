import type { CSSProperties, ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { saveStairs } from './stair-blocks';
import { StairRow } from './stair-row';
import { StaircaseToolbar } from './staircase-toolbar';
import { useStaircase } from './use-staircase';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const LIST_STYLE: CSSProperties = {
  display: 'grid',
  gap: 6,
  margin: 0,
  padding: 0,
  listStyle: 'none',
};

/** The Pitch Staircase: stairs of frequencies made by ratios, to hear and save as an action (v3 pitchstaircase.js). */
export function StaircaseView(props: ToolProps): ReactNode {
  const { api, toolWindow } = props;
  const staircase = useStaircase(props);
  const { stairs, player } = staircase;
  const hertz = stairs.map((stair) => stair.hz);
  return (
    <div style={TOOL_STYLE}>
      <StaircaseToolbar
        api={api}
        staircase={staircase}
        save={() => {
          saveStairs(api, stairs);
          toolWindow.setUnsavedWork(false);
        }}
      />
      <p role="status" style={{ margin: 0 }}>
        {staircase.isOutOfRange ? api.text.find('outOfRange') : ''}
      </p>
      <ol aria-label={api.text.find('stairs')} style={LIST_STYLE}>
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
    </div>
  );
}
