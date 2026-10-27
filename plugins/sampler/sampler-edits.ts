import type {
  BlockId,
  Change,
  EditStep,
  PlainValue,
  Project,
  ProjectAsset,
  ProjectBlock,
} from '@rbs/plugin-api';
import sampleInstrumentBlock from './blocks/sample-instrument';
import { listInside } from './read-samples';

// Every tool action is one edit step, so one undo takes it back (05 §4.3).

const NEW_STACK_PLACE = { x: 40, y: 40 };

// Ids only need to be unique inside the project (05 §3.1).
function freeIds(project: Project, count: number): BlockId[] {
  const ids: BlockId[] = [];
  for (let number = 1; ids.length < count; number += 1) {
    if (project.blocks[`sampler${number}`] === undefined) ids.push(`sampler${number}`);
  }
  return ids;
}

function newSampleBlock(): ProjectBlock {
  const slots = Object.entries(sampleInstrumentBlock.slots ?? {}).map(
    ([slot, definition]): [string, PlainValue] => [slot, definition.default],
  );
  return { name: 'sampler.sample-instrument', slots: Object.fromEntries(slots) };
}

function makeStep(label: string, changes: Change[], focus: BlockId[]): EditStep {
  return { label: `sampler.edits.${label}`, source: 'tool', changes, focus };
}

/** The first sample-instrument block straight inside the sampler block, which the tool edits. */
export function findSampleBlock(project: Project, top: BlockId): BlockId | undefined {
  const inside = listInside(project, top);
  return inside.find((id) => project.blocks[id]?.name === 'sampler.sample-instrument');
}

/** Adds a sampler block holding a sample-instrument block, as a new stack. */
export function addSamplerStep(project: Project): EditStep {
  const [top = '', sample = ''] = freeIds(project, 2);
  const changes: Change[] = [
    { kind: 'addBlock', id: top, block: { name: 'sampler.sampler', inside: { do: sample } } },
    { kind: 'addBlock', id: sample, block: newSampleBlock() },
    { kind: 'addStack', index: project.stacks.length, stack: { top, ...NEW_STACK_PLACE } },
  ];
  return makeStep('addSampler', changes, [top]);
}

// The sampler's sample-instrument block gets the new value; a sampler without one gets one at its end.
function setValueChanges(
  project: Project,
  top: BlockId,
  slot: string,
  value: PlainValue,
): Change[] {
  const id = findSampleBlock(project, top);
  const block = id === undefined ? undefined : project.blocks[id];
  if (id !== undefined && block !== undefined) {
    const before = block.slots?.[slot];
    if (before !== undefined) return [{ kind: 'setSlot', id, slot, before, after: value }];
    // A slot with no saved value can't be set, so the block is swapped for one with every slot saved.
    const slots = { ...newSampleBlock().slots, ...block.slots, [slot]: value };
    return [
      { kind: 'removeBlock', id, block },
      { kind: 'addBlock', id, block: { ...block, slots } },
    ];
  }
  const [newId = ''] = freeIds(project, 1);
  const last = listInside(project, top).at(-1);
  const sample = newSampleBlock();
  return [
    {
      kind: 'addBlock',
      id: newId,
      block: { ...sample, slots: { ...sample.slots, [slot]: value } },
    },
    last === undefined
      ? { kind: 'setLink', parent: top, place: { kind: 'mouth', mouth: 'do' }, after: newId }
      : { kind: 'setLink', parent: last, place: { kind: 'next' }, after: newId },
  ];
}

/** Sets one slot of the sampler's sample-instrument block, like its name or pitch. */
export function setSampleStep(
  project: Project,
  top: BlockId,
  edit: { slot: string; value: PlainValue },
): EditStep {
  return makeStep('change', setValueChanges(project, top, edit.slot, edit.value), [top]);
}

/** Puts a stored sound file in the project, if it isn't there yet, and makes it the sample's file. */
export function chooseFileStep(project: Project, top: BlockId, asset: ProjectAsset): EditStep {
  const isNew = !project.assets.some((each) => each.id === asset.id);
  const addAsset: Change[] = isNew ? [{ kind: 'addAsset', asset }] : [];
  const setFile = setValueChanges(project, top, 'file', { asset: asset.id });
  return makeStep('chooseFile', [...addAsset, ...setFile], [top]);
}
