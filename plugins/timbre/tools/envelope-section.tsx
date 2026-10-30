import type { ReactNode } from 'react';
import { setSettingStep } from '../timbre-edits';
import type { SectionProps } from './section-props';
import { SettingSlider } from './setting-slider';

// The envelope block's slots count 0 to 100, as in v3; the design keeps seconds and a 0 to 1 level.
const PERCENT = 100;
const PARTS = ['attack', 'decay', 'sustain', 'release'] as const;

/** The envelope's four sliders. The first change adds an envelope block if the timbre has none. */
export function EnvelopeSection(props: SectionProps): ReactNode {
  const { api, design, top } = props;
  return (
    <fieldset className="timbre-section rbs-tool-box">
      <legend>{api.text.find('tool.envelope')}</legend>
      {PARTS.map((part) => (
        <SettingSlider
          key={part}
          label={api.text.find(`envelope.slots.${part}`)}
          value={Math.round(design.envelope[part] * PERCENT)}
          min={0}
          max={PERCENT}
          step={1}
          onCommit={(value) => {
            const setting = { block: 'timbre.envelope', slot: part, value };
            props.apply((project) => setSettingStep(project, top, setting));
          }}
        />
      ))}
    </fieldset>
  );
}
