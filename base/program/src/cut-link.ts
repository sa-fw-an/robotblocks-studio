import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { findFreeSpace } from './free-space';
import { writeMouth } from './links';
import type { LinkSpot } from './links';
import { findDefinition } from './placeholders';
import type { ProgramSetup } from './program-setup';

// A slot that loses its plugged block goes back to its default, so it is never left empty (04 §5.1).
function unplugSlot(
  project: Project,
  parent: ProjectBlock,
  spot: Extract<LinkSpot, { kind: 'slot' }>,
  setup: ProgramSetup,
): void {
  const slots = parent.slots;
  if (slots === undefined) return;
  const emptyValue = findDefinition(project, parent, setup)?.slots?.[spot.slot]?.default ?? null;
  const saved = slots[spot.slot];
  if (spot.index !== undefined && saved !== undefined && isList(saved)) {
    slots[spot.slot] = saved.with(spot.index, emptyValue);
  } else {
    slots[spot.slot] = emptyValue;
  }
}

export function cutLink(
  project: Project,
  parent: ProjectBlock,
  spot: LinkSpot,
  setup: ProgramSetup,
): void {
  if (spot.kind === 'next') delete parent.next;
  else if (spot.kind === 'mouth') writeMouth(parent, spot.mouth, undefined);
  else unplugSlot(project, parent, spot, setup);
}

// A new stack goes at the end of the stack order (05 §3.2).
export function makeOwnStack(project: Project, top: BlockId): void {
  const place = findFreeSpace(project.stacks.map((stack) => stack.y));
  project.stacks.push({ top, x: place.x, y: place.y });
}
