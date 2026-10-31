import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, PlainValue, PluginApi, Project } from '@rbs/plugin-api';

/** What a block's slot holds, for the score's edits: a value typed in, or a plugged block, or something the score can't change. */
export type SlotReading =
  { kind: 'plain'; value: PlainValue } | { kind: 'plugged' } | { kind: 'other' };

// The project comes from a file, so a slot is checked before an edit changes it.
/** Reads one slot of a block, if the block is still there and has this name, like `music.pitch`. */
export function readSlot(
  project: Project,
  blockId: BlockId,
  blockName: string,
  slot: string,
): SlotReading {
  const block = project.blocks[blockId];
  const value: PlainValue | undefined = block?.slots?.[slot];
  if (block?.name !== blockName || value === undefined || value === null) return { kind: 'other' };
  if (isPlainObject(value) && typeof value.block === 'string') return { kind: 'plugged' };
  return { kind: 'plain', value };
}

/** The words that say why a slot can't change from the score: it comes from other blocks, or it can only change in the blocks. */
export function cantEditWords(api: PluginApi, reading: SlotReading): string {
  return api.text.find(reading.kind === 'plugged' ? 'edit.fromBlocks' : 'edit.onlyInBlocks');
}

/** One edit step from the score that sets some slots of one block, so one undo takes it back (05 §4). */
export function slotsStep(
  blockId: BlockId,
  before: Record<string, PlainValue>,
  after: Record<string, PlainValue>,
  label: string,
): EditStep {
  const changes: Change[] = Object.entries(after).map(([slot, value]) => ({
    kind: 'setSlot',
    id: blockId,
    slot,
    before: before[slot] ?? null,
    after: value,
  }));
  return { label, source: 'tool', changes, focus: [blockId] };
}

/** The words that say what a note now is after an edit, like "Changed to la 4." */
export function changedWords(api: PluginApi, value: string): string {
  return api.text.find('edit.changed').replace('{value}', value);
}
