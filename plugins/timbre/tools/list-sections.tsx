import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { BlockId, PlainValue } from '@rbs/plugin-api';
import { FILTER_KINDS, ROLLOFFS } from '../design-parts';
import type { ChainLink } from '../mouth-chain';
import { readFilter, readPartial } from '../read-designs';
import { addBlockStep, removeBlockStep, setBlockSlotStep } from '../timbre-edits';
import type { SectionProps } from './section-props';
import { SettingChoice, SettingSlider } from './setting-slider';

const LOWEST_HZ = 20;
const HIGHEST_HZ = 5000;
const WEIGHT_STEP = 0.05;

function makeSlotSetter(props: SectionProps, id: BlockId, slot: string) {
  return (value: PlainValue): void => {
    props.apply((project) => setBlockSlotStep(project, props.top, { id, slot, value }));
  };
}

/** A button that takes this block out of the timbre. */
export function RemoveButton({ props, id }: { props: SectionProps; id: BlockId }): ReactNode {
  return (
    <button
      type="button"
      className="timbre-remove rbs-tool-danger"
      onClick={() => {
        props.apply((project) => removeBlockStep(project, props.top, id));
      }}
    >
      {props.api.text.find('tool.remove')}
    </button>
  );
}

function FilterRow({ props, link }: { props: SectionProps; link: ChainLink }): ReactNode {
  const word = (key: string) => props.api.text.find(key);
  const filter = readFilter(link.block);
  const kinds = FILTER_KINDS.map((kind) => ({ value: kind, word: word(`filter.options.${kind}`) }));
  const rolloffs = ROLLOFFS.map((rolloff) => ({ value: rolloff, word: String(rolloff) }));
  return (
    <div className="timbre-row">
      <SettingChoice
        label={word('filter.slots.type')}
        value={filter.kind}
        choices={kinds}
        onCommit={makeSlotSetter(props, link.id, 'type')}
      />
      <SettingChoice
        label={word('filter.slots.rolloff')}
        value={filter.rolloff}
        choices={rolloffs}
        onCommit={makeSlotSetter(props, link.id, 'rolloff')}
      />
      <SettingSlider
        label={word('filter.slots.frequency')}
        value={filter.hz}
        min={LOWEST_HZ}
        max={HIGHEST_HZ}
        step={1}
        onCommit={makeSlotSetter(props, link.id, 'frequency')}
      />
      <RemoveButton props={props} id={link.id} />
    </div>
  );
}

function PartialRow({ props, link }: { props: SectionProps; link: ChainLink }): ReactNode {
  const weight = readPartial(link.block);
  return (
    <div className="timbre-row">
      <SettingSlider
        label={props.api.text.find('partial.slots.weight')}
        value={weight}
        min={0}
        max={1}
        step={WEIGHT_STEP}
        onCommit={makeSlotSetter(props, link.id, 'weight')}
      />
      <RemoveButton props={props} id={link.id} />
    </div>
  );
}

type ListSectionProps = {
  props: SectionProps;
  blockName: string;
  legend: string;
  addWords: string;
  Row: (row: { props: SectionProps; link: ChainLink }) => ReactNode;
};

function ListSection({ props, blockName, legend, addWords, Row }: ListSectionProps): ReactNode {
  const rows = props.links.filter((link) => link.block.name === blockName);
  return (
    <section role="group" aria-label={props.api.text.find(legend)} className="rbs-tool-card">
      <h3 className="rbs-tool-heading">{props.api.text.find(legend)}</h3>
      {rows.map((link) => (
        <Row key={link.id} props={props} link={link} />
      ))}
      <button
        type="button"
        className="timbre-add"
        onClick={() => {
          props.apply((project) => addBlockStep(project, props.top, blockName));
        }}
      >
        <Icon name="plus" />
        {props.api.text.find(addWords)}
      </button>
    </section>
  );
}

/** One row per filter block inside the timbre, in the order the note plays through them. */
export function FilterSection(props: SectionProps): ReactNode {
  return (
    <ListSection
      props={props}
      blockName="timbre.filter"
      legend="tool.filters"
      addWords="tool.addFilter"
      Row={FilterRow}
    />
  );
}

/** One row per partial block inside the timbre: the first is the note itself, then each harmonic. */
export function PartialSection(props: SectionProps): ReactNode {
  return (
    <ListSection
      props={props}
      blockName="timbre.partial"
      legend="tool.partials"
      addWords="tool.addPartial"
      Row={PartialRow}
    />
  );
}
