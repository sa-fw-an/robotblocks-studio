import type { Registry } from '@rbs/kernel';
import type {
  PlainValue,
  Project,
  ProjectAsset,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import type { SlotPlace } from '../editor-view';
import type { FileChoice } from './file-chooser';

/** The slot a picker is open on: its block's full name, its definition, its value now and its quick picks. */
export type OpenSlot = {
  blockName: string;
  definition: SlotDefinition;
  value: PlainValue;
  quickPicks: readonly PlainValue[];
};

/** The kind a name or file slot holds, from its options (04 §5.4). */
export function kindOf(slot: SlotDefinition): string | undefined {
  if (slot.options === undefined || !('kind' in slot.options)) return undefined;
  return slot.options.kind;
}

function namesInBlock(block: ProjectBlock, registry: Registry, kind: string): string[] {
  const slots = registry.blocks.get(block.name)?.slots ?? {};
  return Object.entries(slots).flatMap(([slotName, slot]) => {
    if (slot.type !== 'name' || kindOf(slot) !== kind) return [];
    const value = block.slots?.[slotName] ?? slot.default;
    return typeof value === 'string' && value !== '' ? [value] : [];
  });
}

// Every name of this kind the project's blocks hold, like each variable name (04 §5.4).
function namesOfKind(project: Project, registry: Registry, kind: string): string[] {
  const names = Object.values(project.blocks).flatMap((block) =>
    namesInBlock(block, registry, kind),
  );
  return [...new Set(names)].sort((first, second) => first.localeCompare(second));
}

// A file slot's kind is the first part of a media type, like `image` for `image/png` (04 §5.2).
function filesOfKind(assets: readonly ProjectAsset[], kind: string | undefined): FileChoice[] {
  const typeStart = kind === undefined ? '' : `${kind}/`;
  return assets
    .filter((asset) => asset.type.startsWith(typeStart))
    .map((asset) => ({ asset: asset.id, name: asset.name }));
}

function quickPicksFor(project: Project, registry: Registry, slot: SlotDefinition): PlainValue[] {
  const ownPicks = slot.quickPicks ?? [];
  const kind = kindOf(slot);
  if (slot.type === 'file') return filesOfKind(project.assets, kind);
  if (slot.type !== 'name' || kind === undefined) return [...ownPicks];
  const names = namesOfKind(project, registry, kind);
  return [...new Set([...names, ...ownPicks])];
}

// A slot holding a Value block has no picker (08 §11.3), and a slot that grows holds a list.
function isPickable(value: ProjectSlotValue): boolean {
  if (Array.isArray(value)) return false;
  return typeof value !== 'object' || value === null || !('block' in value);
}

/** Finds what a picker needs for one slot, or undefined when the block, its kind or the slot is gone. */
export function findOpenSlot(
  project: Project,
  registry: Registry,
  place: SlotPlace,
): OpenSlot | undefined {
  const block = project.blocks[place.block];
  if (block === undefined) return undefined;
  const definition = registry.blocks.get(block.name)?.slots?.[place.slot];
  if (definition === undefined) return undefined;
  // An empty slot is saved as null and opens its picker with nothing picked (04 §5.1).
  const saved = block.slots?.[place.slot];
  const value = saved === undefined ? definition.default : saved;
  if (!isPickable(value)) return undefined;
  const quickPicks = quickPicksFor(project, registry, definition);
  return { blockName: block.name, definition, value, quickPicks };
}
