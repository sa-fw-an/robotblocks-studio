import type {
  BlockDefinition,
  BlockId,
  EditStep,
  Project,
  ProjectSlotValue,
  SlotDefinition,
  SlotTypeName,
} from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { Spot } from '../spots';
import { isPlainBlock } from './block-form';
import { makeBlockId } from './fragments';
import { emptySlot, formOf } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { makeMoveStep } from './move-step';
import { findPlaces, findStackTop, slotItems } from './project-places';
import { finishStep, startStep } from './step-builder';

type SlotSpot = Extract<Spot, { kind: 'slot' }>;

// A value pulled out with a key lands where a popped-out Value does: this far right of and below its stack (08 §6.4).
const BESIDE_STACK = 40;

function onlySlotOf(definition: BlockDefinition): [string, SlotDefinition] | undefined {
  const slots = Object.entries(definition.slots ?? {});
  return slots.length === 1 ? slots[0] : undefined;
}

// An `anything` slot has no plain block of its own, so its value picks one by what it is (04 §6).
function typeForValue(slot: SlotDefinition, value: ProjectSlotValue): SlotTypeName {
  if (slot.type !== 'anything') return slot.type;
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'yes-no';
  return 'text';
}

/** The plain value block that holds a slot's value: one whose only slot has the same type and the same list (04 §4.4). */
function findPlainBlock(
  registry: BlockRegistry,
  slot: SlotDefinition,
  value: ProjectSlotValue,
): { fullName: string; slot: string } | undefined {
  const type = typeForValue(slot, value);
  const options = JSON.stringify(slot.options);
  for (const [fullName, definition] of registry.blocks) {
    const only = onlySlotOf(definition);
    if (!isPlainBlock(definition) || only === undefined) continue;
    const [name, plainSlot] = only;
    const hasSameList = slot.type === 'anything' || JSON.stringify(plainSlot.options) === options;
    if (plainSlot.type === type && hasSameList) return { fullName, slot: name };
  }
  return undefined;
}

// The slot's definition and its typed value, or undefined when it can't be pulled out:
// a plain value block's own slot, or a placeholder's, which can't be edited (05 §9.1).
function readTypedValue(project: Project, registry: BlockRegistry, from: SlotSpot) {
  const holder = formOf(registry, project, findPlaces(project), from.block);
  const definition = holder.slots[from.slot];
  if (definition === undefined || holder.isPlain || holder.isPlaceholder) return undefined;
  const saved = project.blocks[from.block]?.slots?.[from.slot];
  const value = slotItems(saved === undefined ? definition.default : saved)[from.index ?? 0];
  // An empty slot holds no value to pull out (04 §5.1).
  return value === undefined || value === null ? undefined : { definition, value };
}

/** A typed value pulled out of its slot, as a new plain value block that remembers the slot. Undefined if no plain block holds it (08 §6.1). */
export function makePulledOut(
  project: Project,
  registry: BlockRegistry,
  from: SlotSpot,
): MovingBlocks | undefined {
  const typed = readTypedValue(project, registry, from);
  if (typed === undefined) return undefined;
  const { definition, value } = typed;
  const plain = findPlainBlock(registry, definition, value);
  if (plain === undefined) return undefined;
  let id = makeBlockId();
  while (id in project.blocks) id = makeBlockId();
  const block = { name: plain.fullName, slots: { [plain.slot]: value } };
  return { kind: 'new', top: id, blocks: { [id]: block }, from };
}

/** The one edit step that leaves a slot empty: a pulled-out value dropped on the trash (08 §6.4). */
export function makeEmptySlotStep(project: Project, place: SlotSpot): EditStep {
  const builder = startStep(project);
  emptySlot(builder, place);
  return finishStep(builder, 'editor.steps.delete', [place.block]);
}

/** Pulls a typed value out as a loose plain value block beside its stack, as one edit step: the keyboard's way (08 §13.3). Gives back the new block. */
export function pullOutBeside(
  source: ProjectSource,
  registry: BlockRegistry,
  from: SlotSpot,
): BlockId | undefined {
  const project = source.read();
  const moving = makePulledOut(project, registry, from);
  if (moving?.kind !== 'new') return undefined;
  const top = findStackTop(findPlaces(project), from.block);
  const stack = project.stacks.find((candidate) => candidate.top === top);
  const x = (stack?.x ?? 0) + BESIDE_STACK;
  const y = (stack?.y ?? 0) + BESIDE_STACK;
  const step = makeMoveStep(project, registry, moving, { kind: 'newStack', x, y });
  if (step === undefined) return undefined;
  source.apply(step);
  return moving.top;
}
