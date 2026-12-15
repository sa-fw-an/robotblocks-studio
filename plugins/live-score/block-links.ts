import { findParentLink, listChain } from '@rbs/plugin-api';
import type { BlockId, Change, LinkPlace, Project, ProjectBlock } from '@rbs/plugin-api';

/** An edit step being built. Each change is also made on a copy of the project, so the next change knows its `before`. */
export type LinkStep = { project: Project; changes: Change[] };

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

/** The block whose mouth holds this block, walking up the blocks above it in its row; undefined at a stack's top. */
export function holderOf(project: Project, id: BlockId): BlockId | undefined {
  let link = findParentLink(project, id);
  while (link !== undefined && link.place.kind === 'next')
    link = findParentLink(project, link.parent);
  return link?.parent;
}

/** Puts the blocks from `first` to `last`, one row, into the `do` mouth of a new block, which takes their place. */
export function wrapRow(
  step: LinkStep,
  row: { first: BlockId; last: BlockId },
  holder: { id: BlockId; block: ProjectBlock },
): void {
  const link = findParentLink(step.project, row.first);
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
  const link = findParentLink(step.project, holder);
  if (link === undefined) throw new Error(`Block ${holder} is at the top of a stack`);
  const { next: after, inside } = blockIn(step, holder);
  const first = inside?.[DO_MOUTH];
  setLink(step, holder, { kind: 'next' }, undefined);
  setLink(step, holder, { kind: 'mouth', mouth: DO_MOUTH }, undefined);
  setLink(step, link.parent, link.place, first ?? after);
  if (first !== undefined && after !== undefined) {
    setLink(step, listChain(step.project, first).at(-1) ?? first, { kind: 'next' }, after);
  }
  step.changes.push({
    kind: 'removeBlock',
    id: holder,
    block: structuredClone(blockIn(step, holder)),
  });
}
