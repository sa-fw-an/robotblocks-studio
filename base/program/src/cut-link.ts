import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { findFreeSpace } from './free-space';
import { writeMouth } from './links';
import type { LinkSpot } from './links';

// A slot that loses its plugged block is left empty, saved as null.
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

// New stacks go at the end of the stack order.
export function makeOwnStacks(project: Project, tops: readonly BlockId[]): void {
  let stackYs = project.stacks.map((stack) => stack.y);
  for (const top of tops) {
    const place = findFreeSpace(stackYs);
    project.stacks.push({ top, x: place.x, y: place.y });
    // Each new stack is the lowest, so the next needs only its place: a file may have 50,000 loose blocks.
    stackYs = [place.y];
  }
}
