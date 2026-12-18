import { pluggedBlockId } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import {
  actionsByName,
  blocksNamed,
  hasConnectedBlock,
  mouthChain,
  treeHasBlock,
} from './project-walk';

const LOOP_BLOCKS = ['logic.repeat', 'logic.forever'];
// Subtracting from one or counting modulo two both flip a box between 0 and 1.
const TOGGLE_BLOCKS = ['logic.minus', 'logic.mod'];

// True when a block of this name has a plugged block in this slot that holds one of `inside`.
function hasPluggedHolding(
  project: Project,
  name: string,
  slot: string,
  inside: readonly string[],
): boolean {
  return blocksNamed(project, [name]).some((id) => {
    const pluggedId = pluggedBlockId(project.blocks[id]?.slots?.[slot]);
    return pluggedId !== undefined && treeHasBlock(project, pluggedId, inside);
  });
}

function hasArcInLoop(project: Project): boolean {
  return blocksNamed(project, LOOP_BLOCKS).some((id) =>
    mouthChain(project, id, 'do').some((bodyId) => project.blocks[bodyId]?.name === 'turtle.arc'),
  );
}

// The turtles' setup: an action that listens for its signal and moves into its place.
function hasListeningSetup(project: Project): boolean {
  return [...actionsByName(project).values()].some((id) => {
    const body = project.blocks[id]?.inside?.do;
    return (
      treeHasBlock(project, body, ['logic.listen']) &&
      treeHasBlock(project, body, ['turtle.set-xy'])
    );
  });
}

/** True when the conductor arcs in a loop, builds each signal's name with plus, wraps the count with mod, and the turtles listen. */
export function isSignalRingDone(project: Project): boolean {
  return (
    hasPluggedHolding(project, 'logic.broadcast', 'name', ['logic.plus']) &&
    hasArcInLoop(project) &&
    hasConnectedBlock(project, ['logic.mod']) &&
    hasListeningSetup(project)
  );
}

/** True when a box is set to a value worked out with minus or mod, which flips it between 0 and 1. */
export function hasToggleBox(project: Project): boolean {
  return hasPluggedHolding(project, 'logic.set', 'value', TOGGLE_BLOCKS);
}
