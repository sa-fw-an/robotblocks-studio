import { defineBlock } from '@rbs/plugin-api';
import type { PickerProps, PluginContents, SlotTypeDefinition } from '@rbs/plugin-api';
import { Wheel } from '../src/pickers/wheel';
import { SEA_CONTENTS } from './test-base';

const WAVE_SIZES = ['small', 'big'];

// A plugin's own picker, built on the Wheel, with no editor changes (08 §19).
function WavePicker(props: PickerProps) {
  return (
    <Wheel
      label="waves"
      wedges={WAVE_SIZES.map((size) => ({ key: size, word: size }))}
      pickedKey={typeof props.value === 'string' ? props.value : undefined}
      onPick={(size) => {
        props.commit(size);
      }}
    >
      {null}
    </Wheel>
  );
}

const WAVE: SlotTypeDefinition = {
  name: 'wave',
  holds: 'text',
  toText: (value) => (typeof value === 'string' ? value : ''),
  fromText: (text) => text,
  picker: WavePicker,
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
  slotTypes: [WAVE, DEPTH],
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
      name: 'dive',
      palette: 'waves',
      shape: 'command',
      slots: { depth: { type: 'sea.depth', default: 5 } },
    }),
  ],
};
