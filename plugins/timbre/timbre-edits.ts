import type { BlockId, Change, EditStep, PlainValue, Project, ProjectBlock } from '@rbs/plugin-api';
import { SYNTH_BLOCKS } from './design-parts';
import { effectStarts } from './effect-parts';
import { listMouth } from './mouth-chain';
import type { ChainLink } from './mouth-chain';
import { TIMBRE_BLOCKS } from './timbre-blocks';

// Where the tool puts a new timbre block, when the project has none.
const NEW_STACK_PLACE = { x: 40, y: 40 };
const MOUTH = { kind: 'mouth', mouth: 'do' } as const;

// Ids only need to be unique inside the project, so counting up from the block count is enough (05 §3.1).
function freeId(project: Project): BlockId {
  let number = Object.keys(project.blocks).length + 1;
  while (project.blocks[`timbre${number}`] !== undefined) number += 1;
  return `timbre${number}`;
}

/** A block of this full name with every slot at its default, so the tool can change any slot later. */
function makeDesignBlock(name: string): ProjectBlock {
  const definition = TIMBRE_BLOCKS[name];
  // An effect block belongs to the music plugin, so its slots start as the Effects part starts them.
  if (definition === undefined) return { name, slots: effectStarts(name) };
  const slots = definition.slots ?? {};
  const values = Object.entries(slots).map(([slot, slotDefinition]): [string, PlainValue] => [
    slot,
    slotDefinition.default,
  ]);
  return { name, slots: Object.fromEntries(values) };
}

// Every tool action is one edit step, so one undo takes it back (05 §4.3).
function makeStep(label: string, changes: Change[], focus: BlockId[]): EditStep {
  return { label: `timbre.edits.${label}`, source: 'tool', changes, focus };
}

function findLast(project: Project, top: BlockId, names: readonly string[]): ChainLink | undefined {
  return listMouth(project, top).findLast((link) => names.includes(link.block.name));
}

// The new block hangs below the last block in the mouth, or alone in the empty mouth.
function appendChanges(project: Project, top: BlockId, id: BlockId, block: ProjectBlock): Change[] {
  const last = listMouth(project, top).at(-1);
  const link: Change =
    last === undefined
      ? { kind: 'setLink', parent: top, place: MOUTH, after: id }
      : { kind: 'setLink', parent: last.id, place: { kind: 'next' }, after: id };
  return [{ kind: 'addBlock', id, block }, link];
}

// The new block takes the old one's id, so every link to it stays as it is.
function replaceChanges(old: ChainLink, block: ProjectBlock): Change[] {
  const { next } = old.block;
  return [
    { kind: 'removeBlock', id: old.id, block: old.block },
    { kind: 'addBlock', id: old.id, block: next === undefined ? block : { ...block, next } },
  ];
}

// A slot with no saved value can't be set, so the block is swapped for one with every slot saved.
function setSlotChanges(link: ChainLink, slot: string, value: PlainValue): Change[] {
  const before = link.block.slots?.[slot];
  if (before !== undefined) return [{ kind: 'setSlot', id: link.id, slot, before, after: value }];
  const filled = makeDesignBlock(link.block.name);
  return replaceChanges(link, {
    ...filled,
    slots: { ...filled.slots, ...link.block.slots, [slot]: value },
  });
}

/** Adds a timbre block as a new stack, for a tool opened from the Tools list in a project with none. */
export function addTimbreStep(project: Project): EditStep {
  const id = freeId(project);
  const stack = { top: id, ...NEW_STACK_PLACE };
  return makeStep(
    'addTimbre',
    [
      { kind: 'addBlock', id, block: makeDesignBlock('timbre.timbre') },
      { kind: 'addStack', index: project.stacks.length, stack },
    ],
    [id],
  );
}

/** Sets one slot of the last block of this name inside the timbre, adding the block if it has none. */
export function setSettingStep(
  project: Project,
  top: BlockId,
  setting: { block: string; slot: string; value: PlainValue },
): EditStep {
  const link = findLast(project, top, [setting.block]);
  if (link !== undefined) {
    return makeStep('change', setSlotChanges(link, setting.slot, setting.value), [link.id]);
  }
  const id = freeId(project);
  const block = makeDesignBlock(setting.block);
  const added = { ...block, slots: { ...block.slots, [setting.slot]: setting.value } };
  return makeStep('change', appendChanges(project, top, id, added), [id]);
}

/** Sets one slot of one block inside the timbre, like a filter's frequency. */
export function setBlockSlotStep(
  project: Project,
  top: BlockId,
  edit: { id: BlockId; slot: string; value: PlainValue },
): EditStep {
  const link = listMouth(project, top).find((each) => each.id === edit.id);
  if (link === undefined) throw new Error(`Block ${edit.id} isn't inside timbre ${top}`);
  return makeStep('change', setSlotChanges(link, edit.slot, edit.value), [edit.id]);
}

/** Makes the timbre's synth a new block of this name, in place of the synth block that counts now. */
export function chooseSynthStep(project: Project, top: BlockId, blockName: string): EditStep {
  const block = makeDesignBlock(blockName);
  const old = findLast(project, top, SYNTH_BLOCKS);
  if (old !== undefined) return makeStep('chooseSynth', replaceChanges(old, block), [old.id]);
  const id = freeId(project);
  const first = listMouth(project, top)[0];
  const changes: Change[] = [
    { kind: 'addBlock', id, block: first === undefined ? block : { ...block, next: first.id } },
    { kind: 'setLink', parent: top, place: MOUTH, before: first?.id, after: id },
  ];
  return makeStep('chooseSynth', changes, [id]);
}

/** Adds a block of this name at the end of the timbre, like another filter or partial. */
export function addBlockStep(project: Project, top: BlockId, blockName: string): EditStep {
  const id = freeId(project);
  return makeStep('add', appendChanges(project, top, id, makeDesignBlock(blockName)), [id]);
}

/** Takes one block out of the timbre; the blocks below it move up. */
export function removeBlockStep(project: Project, top: BlockId, id: BlockId): EditStep {
  const link = listMouth(project, top).find((each) => each.id === id);
  if (link === undefined) throw new Error(`Block ${id} isn't inside timbre ${top}`);
  const changes: Change[] = [
    { kind: 'setLink', parent: link.parent, place: link.place, before: id, after: link.block.next },
    { kind: 'removeBlock', id, block: link.block },
  ];
  return makeStep('remove', changes, [link.parent]);
}
