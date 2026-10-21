import { defineBlock } from '@rbs/plugin-api';
import type { PickerProps, PluginContents, SlotTypeDefinition } from '@rbs/plugin-api';
import { SEA_CONTENTS } from './test-base';

const WAVE_SIZES = ['small', 'big'];

// A plugin's own picker, built on the Wheel the editor hands it, with no editor changes (08 §19).
function WavePicker(props: PickerProps) {
  const { Wheel } = props.parts;
  const picked = typeof props.value === 'string' ? props.value : undefined;
  const wedges = WAVE_SIZES.map((size) => ({ key: size, word: size }));
  return (
    <Wheel
      picker={props}
      label="waves"
      rings={[{ label: 'size', wedges, picked }]}
      startText={picked ?? ''}
      onPick={(_ring, size) => {
        props.commit(size);
        return size;
      }}
      read={(text) => text}
    />
  );
}

const WAVE: SlotTypeDefinition = {
  name: 'wave',
  holds: 'text',
  toText: (value) => (typeof value === 'string' ? value : ''),
  fromText: (text) => text,
  picker: WavePicker,
};

type SeaService = { echo: (word: string) => string };

// Shows what its plugin's service says about the slot's picker options (08 §11.1).
function TidePicker(props: PickerProps) {
  const sea = props.api.services.get<SeaService>('sea');
  const order = props.pickerOptions.order;
  return <p>{sea.echo(typeof order === 'string' ? order : '')}</p>;
}

const TIDE: SlotTypeDefinition = {
  name: 'tide',
  holds: 'text',
  toText: (value) => (typeof value === 'string' ? value : ''),
  fromText: (text) => text,
  picker: TidePicker,
};

// No picker: the slot is edited as typed text, read the slot type's own way (08 §11.1).
const DEPTH: SlotTypeDefinition = {
  name: 'depth',
  holds: 'number',
  toText: (value) => `${typeof value === 'number' ? value : 0} m`,
  fromText: (text) => {
    const metres = Number.parseFloat(text);
    return Number.isNaN(metres) ? undefined : metres;
  },
};

const FISH_NAME = { type: 'name', default: 'nemo', options: { kind: 'sea.fish' } } as const;

/** The editor's test plugin plus slot types and blocks that the pickers need. */
export const PICKER_SEA_CONTENTS: PluginContents = {
  ...SEA_CONTENTS,
  slotTypes: [WAVE, DEPTH, TIDE],
  start(api) {
    const sea: SeaService = { echo: (word) => `sea heard ${word}` };
    api.services.provide('sea', sea);
  },
  blocks: [
    ...(SEA_CONTENTS.blocks ?? []),
    defineBlock({
      name: 'name-fish',
      palette: 'waves',
      shape: 'command',
      slots: { fish: FISH_NAME },
    }),
    defineBlock({
      name: 'surf',
      palette: 'waves',
      shape: 'command',
      slots: { wave: { type: 'sea.wave', default: 'small' } },
    }),
    defineBlock({
      name: 'turn-tide',
      palette: 'waves',
      shape: 'command',
      slots: { tide: { type: 'sea.tide', default: 'high', pickerOptions: { order: 'fifths' } } },
    }),
    defineBlock({
      name: 'dive',
      palette: 'waves',
      shape: 'command',
      slots: { depth: { type: 'sea.depth', default: 5 } },
    }),
  ],
};
