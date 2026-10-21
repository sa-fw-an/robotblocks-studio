import type { BlockId, PlainValue, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import { withoutField } from './without-field';

// Where a link starts on its parent. `index` is set for one item of a slot that grows (04 §5.5).
export type LinkSpot =
  | { kind: 'next' }
  | { kind: 'mouth'; mouth: string }
  | { kind: 'slot'; slot: string; index?: number };

export type Link = { spot: LinkSpot; child: BlockId };

export function isList(value: ProjectSlotValue): value is readonly PlainValue[] {
  return Array.isArray(value);
}

export function pluggedBlockId(value: ProjectSlotValue): BlockId | undefined {
  if (typeof value !== 'object' || value === null || isList(value)) return undefined;
  if (!('block' in value)) return undefined;
  return typeof value.block === 'string' ? value.block : undefined;
}

function slotLinks(slot: string, value: ProjectSlotValue): Link[] {
  if (!isList(value)) {
    const child = pluggedBlockId(value);
    return child === undefined ? [] : [{ spot: { kind: 'slot', slot }, child }];
  }
  return value.flatMap((item, index) => {
    const child = pluggedBlockId(item);
    return child === undefined ? [] : [{ spot: { kind: 'slot', slot, index }, child }];
  });
}

// Only downward links are saved: the block below, the first block in each mouth, plugged blocks (05 §3.1).
export function listLinks(block: ProjectBlock): Link[] {
  const links: Link[] = [];
  if (block.next !== undefined) links.push({ spot: { kind: 'next' }, child: block.next });
  for (const [mouth, child] of Object.entries(block.inside ?? {})) {
    links.push({ spot: { kind: 'mouth', mouth }, child });
  }
  for (const [slot, value] of Object.entries(block.slots ?? {})) {
    links.push(...slotLinks(slot, value));
  }
  return links;
}

// An empty `inside` is left out, so unlinking and then undoing gives back the same block.
export function writeMouth(block: ProjectBlock, mouth: string, child: BlockId | undefined): void {
  const others = withoutField(block.inside ?? {}, mouth);
  const inside = child === undefined ? others : { ...others, [mouth]: child };
  if (Object.keys(inside).length === 0) delete block.inside;
  else block.inside = inside;
}

// Adds the stack's blocks to `reached`, walking down every link.
export function markStack(project: Project, top: BlockId, reached: Set<BlockId>): void {
  const waiting = [top];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (reached.has(id)) continue;
    reached.add(id);
    const block = project.blocks[id];
    if (block !== undefined) waiting.push(...listLinks(block).map((link) => link.child));
  }
}
