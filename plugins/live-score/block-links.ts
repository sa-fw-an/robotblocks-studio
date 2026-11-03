import type { BlockId, Change, LinkPlace, Project, ProjectBlock } from '@rbs/plugin-api';

/** An edit step being built. Each change is also made on a copy of the project, so the next change knows its `before` (05 §4.1). */
export type LinkStep = { project: Project; changes: Change[] };

/** Where a block hangs: the block above it, and whether it is that block's `next` or the first in one of its mouths. */
type ParentLink = { parent: BlockId; place: LinkPlace };

// The mouth that holds a block's notes, as `tie` and `tuplet` name it.
const DO_MOUTH = 'do';

export function startLinkStep(project: Project): LinkStep {
  return { project: structuredClone(project), changes: [] };
}

function readLink(block: ProjectBlock, place: LinkPlace): BlockId | undefined {
  return place.kind === 'next' ? block.next : block.inside?.[place.mouth];
}

// An empty `inside` is left out, as the Program does, so a later `before` matches.
function writeLink(block: ProjectBlock, place: LinkPlace, child: BlockId | undefined): void {
  if (place.kind === 'next') {
    block.next = child;
    if (child === undefined) delete block.next;
    return;
  }
  const links = Object.entries({ ...block.inside, [place.mouth]: child });
  const kept = links.filter((link): link is [string, BlockId] => link[1] !== undefined);
  block.inside = Object.fromEntries(kept);
  if (kept.length === 0) delete block.inside;
}

function blockIn(step: LinkStep, id: BlockId): ProjectBlock {
  const block = step.project.blocks[id];
  if (block === undefined) throw new Error(`There is no block with the id ${id}`);
  return block;
}

function setLink(step: LinkStep, parent: BlockId, place: LinkPlace, child: BlockId | undefined) {
  const block = blockIn(step, parent);
  const before = readLink(block, place);
  step.changes.push({ kind: 'setLink', parent, place, before, after: child });
  writeLink(block, place, child);
}

// Where a child hangs on this block, if it does.
function placeOn(block: ProjectBlock, child: BlockId): LinkPlace | undefined {
  if (block.next === child) return { kind: 'next' };
  const found = Object.entries(block.inside ?? {}).find(([, id]) => id === child);
  return found === undefined ? undefined : { kind: 'mouth', mouth: found[0] };
}

// The project keeps only downward links (05 §3.1), so a block's parent is found from them.
function parentLinkOf(project: Project, id: BlockId): ParentLink | undefined {
  for (const [parent, block] of Object.entries(project.blocks)) {
    const place = placeOn(block, id);
    if (place !== undefined) return { parent, place };
  }
  return undefined;
}

/** The block whose mouth holds this block, walking up the blocks above it in its row; undefined at a stack's top. */
export function holderOf(project: Project, id: BlockId): BlockId | undefined {
  let link = parentLinkOf(project, id);
  while (link !== undefined && link.place.kind === 'next')
    link = parentLinkOf(project, link.parent);
  return link?.parent;
}

/** The blocks of one row, from `first` down through each `next`; empty without a first block. */
export function rowOf(project: Project, first: BlockId | undefined): BlockId[] {
  const row: BlockId[] = [];
  for (let id = first; id !== undefined; id = project.blocks[id]?.next) row.push(id);
  return row;
}

/** Puts the blocks from `first` to `last`, one row, into the `do` mouth of a new block, which takes their place. */
export function wrapRow(
  step: LinkStep,
  row: { first: BlockId; last: BlockId },
  holder: { id: BlockId; block: ProjectBlock },
): void {
  const link = parentLinkOf(step.project, row.first);
  if (link === undefined) throw new Error(`Block ${row.first} is at the top of a stack`);
  const after = blockIn(step, row.last).next;
  setLink(step, row.last, { kind: 'next' }, undefined);
  setLink(step, link.parent, link.place, undefined);
  const block = { ...holder.block, ...(after === undefined ? {} : { next: after }) };
  step.changes.push({ kind: 'addBlock', id: holder.id, block });
  step.project.blocks[holder.id] = structuredClone(block);
  setLink(step, holder.id, { kind: 'mouth', mouth: DO_MOUTH }, row.first);
  setLink(step, link.parent, link.place, holder.id);
}

/** Takes a block with a `do` mouth away, leaving the blocks in its mouth where it was. */
export function unwrapHolder(step: LinkStep, holder: BlockId): void {
  const link = parentLinkOf(step.project, holder);
  if (link === undefined) throw new Error(`Block ${holder} is at the top of a stack`);
  const { next: after, inside } = blockIn(step, holder);
  const first = inside?.[DO_MOUTH];
  setLink(step, holder, { kind: 'next' }, undefined);
  setLink(step, holder, { kind: 'mouth', mouth: DO_MOUTH }, undefined);
  setLink(step, link.parent, link.place, first ?? after);
  if (first !== undefined && after !== undefined) {
    setLink(step, rowOf(step.project, first).at(-1) ?? first, { kind: 'next' }, after);
  }
  step.changes.push({
    kind: 'removeBlock',
    id: holder,
    block: structuredClone(blockIn(step, holder)),
  });
}
