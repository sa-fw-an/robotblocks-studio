import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { findFreeSpace } from './free-space';
import { writeMouth } from './links';
import type { LinkSpot } from './links';

// A slot that loses its plugged block is left empty, saved as null (04 §5.1).
function unplugSlot(parent: ProjectBlock, spot: Extract<LinkSpot, { kind: 'slot' }>): void {
  const slots = parent.slots;
  if (slots === undefined) return;
  const saved = slots[spot.slot];
  if (spot.index !== undefined && saved !== undefined && isList(saved)) {
    slots[spot.slot] = saved.with(spot.index, null);
  } else {
    slots[spot.slot] = null;
  }
}

export function cutLink(parent: ProjectBlock, spot: LinkSpot): void {
  if (spot.kind === 'next') delete parent.next;
  else if (spot.kind === 'mouth') writeMouth(parent, spot.mouth, undefined);
  else unplugSlot(parent, spot);
}

// A new stack goes at the end of the stack order (05 §3.2).
export function makeOwnStack(project: Project, top: BlockId): void {
  const place = findFreeSpace(project.stacks.map((stack) => stack.y));
  project.stacks.push({ top, x: place.x, y: place.y });
}
