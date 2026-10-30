import { START_MOUTH } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, LinkPlace, Project, ProjectBlock } from '@rbs/plugin-api';
import type { GridRow } from './grid';
import { readRow } from './read-setup';
import type { OptionalPlugins } from './read-setup';
import { makeIdMaker, rowBlock } from './write-blocks';

const MOUTH: LinkPlace = { kind: 'mouth', mouth: START_MOUTH };
const NEXT: LinkPlace = { kind: 'next' };

type NewRowBlock = { id: BlockId; block: ProjectBlock };

/** How the mouth changes: the row blocks kept, dropped and added, and the new order of the whole mouth. */
type MouthPlan = { kept: BlockId[]; dropped: BlockId[]; added: NewRowBlock[]; chain: BlockId[] };

function listMouthIds(project: Project, toolBlock: BlockId): BlockId[] {
  const ids: BlockId[] = [];
  let id = project.blocks[toolBlock]?.inside?.[START_MOUTH];
  while (id !== undefined && project.blocks[id] !== undefined) {
    ids.push(id);
    id = project.blocks[id]?.next;
  }
  return ids;
}

// The rows are matched to the row blocks in order; extra blocks go, and extra rows come in under the
// last row block, or at the top of the mouth when it has none, as v3 adds them.
function planMouth(
  project: Project,
  toolBlock: BlockId,
  rows: readonly GridRow[],
  plugins: OptionalPlugins,
): MouthPlan {
  const mouth = listMouthIds(project, toolBlock);
  const rowIds = mouth.filter((id) => {
    const block = project.blocks[id];
    return block !== undefined && readRow(block, plugins) !== undefined;
  });
  const kept = rowIds.slice(0, rows.length);
  const dropped = rowIds.slice(rows.length);
  const nextId = makeIdMaker(project);
  const added = rows.slice(rowIds.length).map((row) => ({ id: nextId(), block: rowBlock(row) }));
  const chain = mouth.filter((id) => !dropped.includes(id));
  const lastKept = kept.at(-1);
  const place = lastKept === undefined ? 0 : chain.indexOf(lastKept) + 1;
  chain.splice(place, 0, ...added.map((entry) => entry.id));
  return { kept, dropped, added, chain };
}

// Slot values are plain data, so the same text means the same value.
function isSameSlotValue(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

// A block of the same name keeps its id and only its slots change; another kind of row is a new block
// with the old id, so every link to it stays (v3's _blockReplace).
function rewriteChanges(id: BlockId, old: ProjectBlock, row: GridRow): Change[] {
  const wanted = rowBlock(row);
  if (wanted.name !== old.name) {
    const block = old.next === undefined ? wanted : { ...wanted, next: old.next };
    return [
      { kind: 'removeBlock', id, block: old },
      { kind: 'addBlock', id, block },
    ];
  }
  return Object.entries(wanted.slots ?? {}).flatMap(([slot, after]): Change[] => {
    const before = old.slots?.[slot];
    if (before === undefined || isSameSlotValue(before, after)) return [];
    return [{ kind: 'setSlot', id, slot, before, after }];
  });
}

// Each block's link to the block under it, and the tool block's to the first, set to the new order.
// A new block isn't in the project yet: it is added with its link already set.
function linkChanges(project: Project, toolBlock: BlockId, chain: BlockId[]): Change[] {
  return [toolBlock, ...chain].flatMap((parent, index): Change[] => {
    const block = project.blocks[parent];
    if (block === undefined) return [];
    const place = index === 0 ? MOUTH : NEXT;
    const before = index === 0 ? block.inside?.[START_MOUTH] : block.next;
    const after = chain[index];
    return before === after ? [] : [{ kind: 'setLink', parent, place, before, after }];
  });
}

/** Which tool block's mouth the rows go into, which plugins make rows, and the edit step's label. */
export type RowsEdit = { toolBlock: BlockId; plugins: OptionalPlugins; label: string };

/** The one edit step that makes the row blocks in the tool block's mouth match these rows, top to bottom. Other blocks, like rhythms, stay. */
export function makeRowsStep(project: Project, rows: readonly GridRow[], edit: RowsEdit): EditStep {
  const { toolBlock, label } = edit;
  const { kept, dropped, added, chain } = planMouth(project, toolBlock, rows, edit.plugins);
  const changes: Change[] = [];
  kept.forEach((id, index) => {
    const old = project.blocks[id];
    const row = rows[index];
    if (old !== undefined && row !== undefined) changes.push(...rewriteChanges(id, old, row));
  });
  for (const { id, block } of added) {
    const next = chain[chain.indexOf(id) + 1];
    changes.push({ kind: 'addBlock', id, block: next === undefined ? block : { ...block, next } });
  }
  changes.push(...linkChanges(project, toolBlock, chain));
  for (const id of dropped) {
    const block = project.blocks[id];
    if (block !== undefined) changes.push({ kind: 'removeBlock', id, block });
  }
  return { label, source: 'tool', changes, focus: [toolBlock] };
}
