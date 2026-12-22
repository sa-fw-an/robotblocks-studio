import type { ReactNode } from 'react';
import { ToolChoices } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { WAVES } from '../design-parts';
import { chooseSynthStep, setSettingStep } from '../timbre-edits';
import { pluggedWords } from './section-props';
import type { SectionProps } from './section-props';
import { SettingChoice, SettingSlider } from './setting-slider';

// Each kind of synth and the block that makes it, in the order the tool shows them.
const KINDS = [
  { kind: 'oscillator', block: 'timbre.oscillator' },
  { kind: 'am', block: 'timbre.am-synth' },
  { kind: 'fm', block: 'timbre.fm-synth' },
  { kind: 'duo', block: 'timbre.duo-synth' },
] as const;

// Slider ends cover the usual range; a typed slot on the block can still go further.
const MOST_PARTIALS = 20;
const MOST_HARMONICITY = 8;
const MOST_MODULATION = 30;
const MOST_VIBRATO_RATE = 30;
const FULL = 100;

// How a setting changes its slot, and whether a plugged block gives its value instead.
function settingOf(props: SectionProps, block: string, slot: string) {
  const link = props.links.findLast((each) => each.block.name === block);
  return {
    pluggedWords: pluggedWords(props.api, link, slot),
    onCommit: (value: PlainValue): void => {
      props.apply((project) => setSettingStep(project, props.top, { block, slot, value }));
    },
  };
}

function OscillatorSettings(props: SectionProps): ReactNode {
  const { api, design } = props;
  if (design.synth.kind !== 'oscillator') return null;
  const word = (key: string) => api.text.find(key);
  const waves = WAVES.map((wave) => ({ value: wave, word: word(`oscillator.options.${wave}`) }));
  return (
    <>
      <SettingChoice
        label={word('oscillator.slots.type')}
        value={design.synth.wave}
        choices={waves}
        {...settingOf(props, 'timbre.oscillator', 'type')}
      />
      <SettingSlider
        label={word('oscillator.slots.partials')}
        value={design.synth.partialCount}
        min={0}
        max={MOST_PARTIALS}
        step={1}
        {...settingOf(props, 'timbre.oscillator', 'partials')}
      />
    </>
  );
}

function SynthSettings(props: SectionProps): ReactNode {
  const { api, design } = props;
  const synth = design.synth;
  switch (synth.kind) {
    case 'oscillator':
      return <OscillatorSettings {...props} />;
    case 'am':
      return (
        <SettingSlider
          label={api.text.find('am-synth.slots.harmonicity')}
          value={synth.harmonicity}
          min={0}
          max={MOST_HARMONICITY}
          step={0.5}
          {...settingOf(props, 'timbre.am-synth', 'harmonicity')}
        />
      );
    case 'fm':
      return <FmSettings {...props} />;
    case 'duo':
      return <DuoSettings {...props} />;
  }
}

function FmSettings(props: SectionProps): ReactNode {
  const { api, design } = props;
  if (design.synth.kind !== 'fm') return null;
  return (
    <>
      <SettingSlider
        label={api.text.find('fm-synth.slots.modulation')}
        value={design.synth.modulationIndex}
        min={0}
        max={MOST_MODULATION}
        step={1}
        {...settingOf(props, 'timbre.fm-synth', 'modulation')}
      />
      <SettingSlider
        label={api.text.find('fm-synth.slots.harmonicity')}
        value={design.synth.harmonicity}
        min={0}
        max={MOST_HARMONICITY}
        step={0.5}
        {...settingOf(props, 'timbre.fm-synth', 'harmonicity')}
      />
    </>
  );
}

function DuoSettings(props: SectionProps): ReactNode {
  const { api, design } = props;
  if (design.synth.kind !== 'duo') return null;
  const { vibrato } = design.synth;
  return (
    <>
      <SettingSlider
        label={api.text.find('duo-synth.slots.rate')}
        value={vibrato.rateHz}
        min={0}
        max={MOST_VIBRATO_RATE}
        step={1}
        {...settingOf(props, 'timbre.duo-synth', 'rate')}
      />
      <SettingSlider
        label={api.text.find('duo-synth.slots.intensity')}
        value={vibrato.depth}
        min={0}
        max={FULL}
        step={1}
        {...settingOf(props, 'timbre.duo-synth', 'intensity')}
      />
    </>
  );
}

/** Which synth the timbre is, and that synth's own settings. */
export function SynthSection(props: SectionProps): ReactNode {
  const { api, design, top } = props;
  const title = api.text.find('tool.synth');
  return (
    <section role="group" aria-label={title} className="rbs-tool-card">
      <h3 className="rbs-tool-heading">{title}</h3>
      <ToolChoices
        label={title}
        choices={KINDS.map(({ kind }) => ({
          value: kind,
          label: api.text.find(`tool.kinds.${kind}`),
        }))}
        chosen={design.synth.kind}
        onChoose={(kind) => {
          const block = KINDS.find((each) => each.kind === kind)?.block;
          if (block === undefined || kind === design.synth.kind) return;
          props.apply((project) => chooseSynthStep(project, top, block));
        }}
      />
      <SynthSettings {...props} />
    </section>
  );
}
