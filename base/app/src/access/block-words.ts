import { isList } from '@rbs/plugin-api';
import type {
  AssetRef,
  BlockDefinition,
  BlockId,
  PlainObject,
  PlainValue,
  PluggedBlock,
  Project,
  ProjectSlotValue,
  SlotTypeName,
} from '@rbs/plugin-api';
import { markStack, pluggedBlockId } from '@rbs/program';
import type { BlockLook } from '../block-looks';
import type { FindText } from '../find-text';
import type { FindSlotType } from '../editor/value-fit';
import { listMouths, listSlots } from './block-places';
import type { BlockPlace, Holder } from './block-places';
import { fillWords } from '../window/language-files';

/** Gives a block's look by full name, or undefined for a placeholder. The join passes `lookUpBlock` here. */
export type LookUp = (fullName: string) => BlockLook | undefined;

/** What reading a block out loud needs: the project now, the words, the block looks and the plugins' slot types. */
export type Reading = {
  project: Project;
  findText: FindText;
  lookUp: LookUp;
  findSlotType: FindSlotType;
};

const BASE_TYPES = ['number', 'text', 'yes-no', 'anything'];

// A plugged-in Value is read by its name, and a file by the name it was added with.
function readObject(reading: Reading, value: PlainObject | PluggedBlock | AssetRef): string {
  const plugged = pluggedBlockId(value);
  if (plugged !== undefined) return nameBlock(reading, plugged);
  const asset = reading.project.assets.find(
    (known) => 'asset' in value && known.id === value.asset,
  );
  return asset?.name ?? JSON.stringify(value);
}

function readBaseValue(reading: Reading, value: PlainValue): string {
  if (typeof value === 'boolean') return reading.findText(value ? 'access.yes' : 'access.no');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

// A plugin's slot type turns its own values into words, like "sol 4" for a pitch (04 §5.2).
function readValue(
  reading: Reading,
  value: ProjectSlotValue | undefined,
  slotType: SlotTypeName | undefined,
): string {
  if (value === undefined || value === null || value === '')
    return reading.findText('access.empty');
  if (isList(value)) return value.map((item) => readValue(reading, item, slotType)).join(', ');
  if (typeof value === 'object' && (pluggedBlockId(value) !== undefined || 'asset' in value)) {
    return readObject(reading, value);
  }
  const pluginType = slotType === undefined ? undefined : reading.findSlotType(slotType);
  return pluginType === undefined ? readBaseValue(reading, value) : pluginType.toText(value);
}

/** A block's name with its slot values, like "repeat 4": its label, then its values in slot order (08 §14). */
export function nameBlock(reading: Reading, id: BlockId): string {
  const block = reading.project.blocks[id];
  if (block === undefined) return id;
  const look = reading.lookUp(block.name);
  // A placeholder is named by its full name, like `drums.kit` (08 §4.4).
  if (look === undefined) return block.name;
  const slots = look.definition.slots ?? {};
  const slotNames = listSlots(block, look.definition);
  // A block with two or more slots shows each slot's name, so it is read too, as it is seen (08 §4.2).
  const isNamed = slotNames.length >= 2;
  const values = slotNames.map((slot) => {
    const value = readValue(reading, block.slots?.[slot], slots[slot]?.type);
    if (!isNamed) return value;
    const name = look.text.slots[slot] ?? slot;
    return fillWords(reading.findText('access.namedValue'), { name, value });
  });
  if (values.length === 0) return look.text.label;
  const nameWithValues = reading.findText('access.nameWithValues');
  return fillWords(nameWithValues, { label: look.text.label, values: values.join(' ') });
}

/** A slot read out as "times: 4". Its picker opens with Enter (08 §14). */
export function describeSlot(reading: Reading, id: BlockId, slot: string): string {
  const block = reading.project.blocks[id];
  const look = block === undefined ? undefined : reading.lookUp(block.name);
  return fillWords(reading.findText('access.slot'), {
    name: look?.text.slots[slot] ?? slot,
    value: readValue(reading, block?.slots?.[slot], look?.definition.slots?.[slot]?.type),
  });
}

function describeShape(reading: Reading, definition: BlockDefinition): string {
  const { findText } = reading;
  const shape = findText(`access.shapes.${definition.shape}`);
  if (definition.shape === 'value') {
    // A plugin's value type has no words of its own yet, so it is read by its short name, like "pitch".
    const type = BASE_TYPES.includes(definition.gives)
      ? findText(`access.types.${definition.gives}`)
      : definition.gives.slice(definition.gives.indexOf('.') + 1);
    return fillWords(shape, { type });
  }
  if (definition.shape !== 'holder') return shape;
  const count = definition.mouths.length;
  const mouths = count === 1 ? findText('access.mouthsOne') : findText('access.mouthsMany');
  return `${shape}, ${fillWords(mouths, { count })}`;
}

/** Says which block holds this one, like "inside repeat 4" or "in test of if" (08 §14). */
export function describeHolder(reading: Reading, holder: Holder): string {
  const block = nameBlock(reading, holder.block);
  const look = reading.lookUp(reading.project.blocks[holder.block]?.name ?? '');
  if ('slot' in holder) {
    const slot = look?.text.slots[holder.slot] ?? holder.slot;
    return fillWords(reading.findText('access.inSlot'), { slot, block });
  }
  const mouth = look?.text.mouths[holder.mouth];
  if (mouth === undefined) return fillWords(reading.findText('access.insideBlock'), { block });
  return fillWords(reading.findText('access.insideMouth'), { block, mouth });
}

function countHidden(project: Project, id: BlockId, definition: BlockDefinition | undefined) {
  const block = project.blocks[id];
  if (block?.collapsed !== true) return 0;
  const hidden = new Set<BlockId>();
  for (const mouth of listMouths(block, definition)) {
    const first = block.inside?.[mouth];
    if (first !== undefined) markStack(project, first, hidden);
  }
  return hidden.size;
}

function describePlace(reading: Reading, id: BlockId, place: BlockPlace): string[] {
  const holder = place.holder === undefined ? [] : [describeHolder(reading, place.holder)];
  if (place.holder !== undefined && 'slot' in place.holder) return holder;
  const position = fillWords(reading.findText('access.position'), {
    position: place.row.indexOf(id) + 1,
    count: place.row.length,
  });
  return [...holder, position];
}

/** The whole label a screen reader hears on a block: name and values, shape, place, hidden blocks (08 §14). */
export function describeBlock(reading: Reading, id: BlockId, place: BlockPlace): string {
  const name = nameBlock(reading, id);
  const look = reading.lookUp(reading.project.blocks[id]?.name ?? '');
  const where = describePlace(reading, id, place);
  if (look === undefined) {
    return [fillWords(reading.findText('access.placeholder'), { name }), ...where].join(', ');
  }
  const hiddenCount = countHidden(reading.project, id, look.definition);
  const hidden =
    hiddenCount === 0
      ? []
      : [fillWords(reading.findText('access.hiddenBlocks'), { count: hiddenCount })];
  return [name, describeShape(reading, look.definition), ...where, ...hidden].join(', ');
}
