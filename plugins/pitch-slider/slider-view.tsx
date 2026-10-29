import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { SliderColumn } from './slider-column';
import { readStartingFrequencies, saveFrequencies } from './slider-blocks';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 16 };

/** The Pitch Slider: a slider for each hertz block, to hear frequencies and save them as notes (v3 pitchslider.js). */
export function SliderView({ api, toolWindow }: ToolProps): ReactNode {
  const [startingFrequencies] = useState(() => readStartingFrequencies(api, toolWindow.openedFrom));
  const [frequencies, setFrequencies] = useState(startingFrequencies);
  const setFrequency = (index: number, hz: number) => {
    setFrequencies(frequencies.map((old, place) => (place === index ? hz : old)));
    toolWindow.setUnsavedWork(true);
  };
  return (
    <div style={TOOL_STYLE}>
      <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
        <button
          type="button"
          onClick={() => {
            saveFrequencies(api, frequencies);
            toolWindow.setUnsavedWork(false);
          }}
        >
          {api.text.find('save')}
        </button>
      </div>
      <p style={{ margin: 0 }}>{api.text.find('hint')}</p>
      <div style={ROW_STYLE}>
        {frequencies.map((hz, index) => (
          <SliderColumn
            key={index}
            api={api}
            number={index + 1}
            hz={hz}
            startingHz={startingFrequencies[index] ?? hz}
            setHz={(changed) => {
              setFrequency(index, changed);
            }}
          />
        ))}
      </div>
    </div>
  );
}
