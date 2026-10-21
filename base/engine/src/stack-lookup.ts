import type {
  AnySlotValues,
  BlockId,
  FoundStack,
  PlainValue,
  ProjectBlock,
  StartBlock,
  Trigger,
} from '@rbs/plugin-api';
import type { EngineState } from './engine-state';
import { pluggedBlockId } from '@rbs/program';
import { readSavedValue } from './slot-value';

type StartStack = { top: BlockId; block: ProjectBlock; definition: StartBlock };

// Every stack whose top is a Start block, in stack order (05 §3.2).
function listStartStacks(state: EngineState): StartStack[] {
  const project = state.readProject();
  const found: StartStack[] = [];
  for (const { top } of project.stacks) {
    const block = project.blocks[top];
    if (block === undefined) continue;
    const definition = state.blocks.get(block.name)?.definition;
    if (definition?.shape === 'start') found.push({ top, block, definition });
  }
  return found;
}

function readStartSlots({ block, definition }: StartStack): AnySlotValues {
  const values: AnySlotValues = {};
  for (const [name, slot] of Object.entries(definition.slots ?? {})) {
    const saved = block.slots?.[name] ?? slot.default;
    // A Start block's slots are read before its thread exists, so a plugged block can't run there.
    values[name] = readSavedValue(slot, pluggedBlockId(saved) === undefined ? saved : slot.default);
  }
  return values;
}

function triggerOf(state: EngineState, top: BlockId): Trigger | undefined {
  const block = state.readProject().blocks[top];
  if (block === undefined) return undefined;
  const definition = state.blocks.get(block.name)?.definition;
  return definition?.shape === 'start' ? definition.trigger : undefined;
}

export function findStacks(state: EngineState, startBlock: string): FoundStack[] {
  return listStartStacks(state)
    .filter((stack) => stack.block.name === startBlock)
    .map((stack) => ({ id: stack.top, slots: readStartSlots(stack) }));
}

export function findTriggeredStacks(state: EngineState, name: string, data: PlainValue): BlockId[] {
  return listStartStacks(state)
    .filter((stack) => {
      const trigger = stack.definition.trigger;
      if (typeof trigger !== 'object' || trigger.on !== name) return false;
      return trigger.matches === undefined || trigger.matches(readStartSlots(stack), data);
    })
    .map((stack) => stack.top);
}

export function findPlayStacks(state: EngineState): BlockId[] {
  return listStartStacks(state)
    .filter((stack) => stack.definition.trigger === 'play')
    .map((stack) => stack.top);
}

// An outside trigger stack keeps a run listening after all threads end (06 §6.1).
export function isListening(state: EngineState): boolean {
  return listStartStacks(state).some((stack) => {
    const trigger = stack.definition.trigger;
    return typeof trigger === 'object' && state.outsideTriggers.has(trigger.on);
  });
}

export function isToolStack(state: EngineState, top: BlockId): boolean {
  return triggerOf(state, top) === 'tool';
}

export function readThreadName(state: EngineState, top: BlockId): string {
  if (triggerOf(state, top) === undefined) return '';
  const name = state.readProject().blocks[top]?.slots?.name;
  return typeof name === 'string' ? name : '';
}
