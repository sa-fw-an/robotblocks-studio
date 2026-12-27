import { assetIdOf, isList, mouthsOf, pluggedBlockId } from '@rbs/plugin-api';
import type {
  AssetRef,
  BlockDefinition,
  BlockId,
  PlainObject,
  PlainValue,
  PluggedBlock,
  Project,
  ProjectSlotValue,
  SlotDefinition,
  SlotTypeName,
} from '@rbs/plugin-api';
import type { BlockLook } from '../block-looks';
import type { FindText } from '../find-text';
import { chosenAsset, wantedFileWords } from '../editor/file-face';
import { choiceWords } from '../editor/slot-text';
import { countHiddenBlocks } from '../editor/hidden-blocks';
import type { FindSlotType } from '../editor/value-fit';
import { listSlots } from './block-places';
import type { BlockPlace, Holder } from './block-places';
import { shortNameOf } from '../full-name';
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

// A file slot says the file's name, or what it wants while empty, like "Choose a picture".
function readFile(
  reading: Reading,
  value: ProjectSlotValue | undefined,
  slot: SlotDefinition,
): string {
  const asset = chosenAsset(reading.project, value);
  return asset?.name ?? wantedFileWords(slot, reading.findText);
}

// A plugin's slot type turns its own values into words, like "red" for a color.
function readValue(
  reading: Reading,
  value: ProjectSlotValue | undefined,
  slotType: SlotTypeName | undefined,
): string {
  if (value === undefined || value === null || value === '')
    return reading.findText('access.empty');
  if (isList(value)) return value.map((item) => readValue(reading, item, slotType)).join(', ');
  if (
    typeof value === 'object' &&
    (pluggedBlockId(value) !== undefined || assetIdOf(value) !== undefined)
  ) {
    return readObject(reading, value);
  }
  const pluginType = slotType === undefined ? undefined : reading.findSlotType(slotType);
  return pluginType === undefined ? readBaseValue(reading, value) : pluginType.toText(value);
}

function readSlotValue(
  reading: Reading,
  blockName: string | undefined,
  value: ProjectSlotValue | undefined,
  slot: SlotDefinition | undefined,
): string {
  if (slot?.type === 'file') return readFile(reading, value, slot);
  // An empty slot is saved as null, so a slot with no saved value shows its default.
  if (value === undefined && slot !== undefined)
    return readSlotValue(reading, blockName, slot.default, slot);
  if (slot?.type === 'dropdown' && blockName !== undefined && typeof value === 'string')
    return choiceWords(reading.findText, blockName, value);
  return readValue(reading, value, slot?.type);
}

/** A block's name with its slot values, like "repeat 4": its label, then its values in slot order. */
export function nameBlock(reading: Reading, id: BlockId): string {
  const block = reading.project.blocks[id];
  if (block === undefined) return id;
  const look = reading.lookUp(block.name);
  // A placeholder is named without its plugin, like `sparkle` for `extras.sparkle`.
  if (look === undefined) return shortNameOf(block.name);
  const slots = look.definition.slots ?? {};
  const values = listSlots(block, look.definition).map((slot) =>
    readSlotValue(reading, block.name, block.slots?.[slot], slots[slot]),
  );
  if (values.length === 0) return look.text.label;
  const nameWithValues = reading.findText('access.nameWithValues');
  return fillWords(nameWithValues, { label: look.text.label, values: values.join(' ') });
}

/** A slot read out as "times: 4". Its picker opens with Enter. */
export function describeSlot(reading: Reading, id: BlockId, slot: string): string {
  const block = reading.project.blocks[id];
  const look = block === undefined ? undefined : reading.lookUp(block.name);
  return fillWords(reading.findText('access.slot'), {
    name: look?.text.slots[slot] ?? slot,
    value: readSlotValue(
      reading,
      block?.name,
      block?.slots?.[slot],
      look?.definition.slots?.[slot],
    ),
  });
}

function nameShape({ findText }: Reading, definition: BlockDefinition): string {
  const shape = findText(`access.shapes.${definition.shape}`);
  if (definition.shape !== 'value') return shape;
  // A plugin's value type has no words of its own, so it is read by its short name, like "color".
  const type = BASE_TYPES.includes(definition.gives)
    ? findText(`access.types.${definition.gives}`)
    : shortNameOf(definition.gives);
  return fillWords(shape, { type });
}

function describeShape(reading: Reading, definition: BlockDefinition): string {
  const shape = nameShape(reading, definition);
  if (definition.shape !== 'holder' && definition.shape !== 'value') return shape;
  const count = mouthsOf(definition).length;
  if (count === 0) return shape;
  const mouths = reading.findText(count === 1 ? 'access.mouthsOne' : 'access.mouthsMany');
  return `${shape}, ${fillWords(mouths, { count })}`;
}

/** Says which block holds this one, like "inside repeat 4" or "in test of if". */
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

function describePlace(reading: Reading, id: BlockId, place: BlockPlace): string[] {
  const holder = place.holder === undefined ? [] : [describeHolder(reading, place.holder)];
  if (place.holder !== undefined && 'slot' in place.holder) return holder;
  const position = fillWords(reading.findText('access.position'), {
    position: place.row.indexOf(id) + 1,
    count: place.row.length,
  });
  return [...holder, position];
}

// A collapsed block says so, and how many blocks it hides.
function describeCollapsed(reading: Reading, id: BlockId): string[] {
  if (reading.project.blocks[id]?.collapsed !== true) return [];
  const count = countHiddenBlocks(reading.project, id);
  const collapsed = reading.findText('access.collapsed');
  if (count === 0) return [collapsed];
  return [collapsed, fillWords(reading.findText('access.hiddenBlocks'), { count })];
}

/** The whole label a screen reader hears on a block: name and values, shape, place, hidden blocks. */
export function describeBlock(reading: Reading, id: BlockId, place: BlockPlace): string {
  const name = nameBlock(reading, id);
  const look = reading.lookUp(reading.project.blocks[id]?.name ?? '');
  const where = describePlace(reading, id, place);
  if (look === undefined) {
    return [fillWords(reading.findText('access.placeholder'), { name }), ...where].join(', ');
  }
  return [
    name,
    describeShape(reading, look.definition),
    ...where,
    ...describeCollapsed(reading, id),
  ].join(', ');
}
