import type { ReactNode } from 'react';
import { setSettingStep } from '../timbre-edits';
import { pluggedWords } from './section-props';
import type { SectionProps } from './section-props';
import { EnvelopePicture } from './envelope-picture';
import { SettingSlider } from './setting-slider';

// The envelope block's slots count 0 to 100; the design keeps seconds and a 0 to 1 level.
const PERCENT = 100;
const PARTS = ['attack', 'decay', 'sustain', 'release'] as const;

/** The envelope's shape and its four sliders. The first change adds an envelope block if the timbre has none. */
export function EnvelopeSection(props: SectionProps): ReactNode {
  const { api, design, top } = props;
  const envelope = props.links.findLast((each) => each.block.name === 'timbre.envelope');
  return (
    <section role="group" aria-label={api.text.find('tool.envelope')} className="rbs-tool-card">
      <h3 className="rbs-tool-heading">{api.text.find('tool.envelope')}</h3>
      <EnvelopePicture envelope={design.envelope} />
      {PARTS.map((part) => (
        <SettingSlider
          key={part}
          label={api.text.find(`envelope.slots.${part}`)}
          value={Math.round(design.envelope[part] * PERCENT)}
          min={0}
          max={PERCENT}
          step={1}
          pluggedWords={pluggedWords(api, envelope, part)}
          onCommit={(value) => {
            const setting = { block: 'timbre.envelope', slot: part, value };
            props.apply((project) => setSettingStep(project, top, setting));
          }}
        />
      ))}
    </section>
  );
}
