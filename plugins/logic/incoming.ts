import type { Incoming, IncomingChanges, IncomingSlot } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from './actions';
import { BROADCAST_NAME_SLOT } from './broadcasts';
import { combineVariables } from './incoming-variables';
import { findNameSlots, keysOf, namesOf, renamedSlots, renameKeys } from './name-slots';
import type { NameSlot } from './name-slots';

const ACTION_BLOCK = 'logic.action';

// An incoming name that one of the project's defining slots holds gets a new name, and every incoming slot
// with that name follows. Every name of the kind, in both projects, stays taken.
function renameClashing(
  incoming: Incoming,
  kind: string,
  isDefining: (slot: NameSlot) => boolean,
): IncomingSlot[] {
  const projectSlots = findNameSlots(incoming.project, incoming.findBlock, kind);
  const incomingSlots = findNameSlots(incoming.incoming, incoming.findBlock, kind);
  const projectKeys = keysOf(projectSlots.filter(isDefining));
  const incomingKeys = [...keysOf(incomingSlots.filter(isDefining))];
  const clashing = new Set(incomingKeys.filter((key) => projectKeys.has(key)));
  const taken = namesOf([...projectSlots, ...incomingSlots]);
  const renames = renameKeys(clashing, namesOf(incomingSlots), taken);
  return renamedSlots(incomingSlots, renames);
}

// Only an action block defines an action, so an incoming call with no incoming action keeps calling the project's own.
function renameActions(incoming: Incoming): IncomingSlot[] {
  const isAction = (slot: NameSlot) => slot.blockName === ACTION_BLOCK;
  return renameClashing(incoming, ACTION_NAME_SLOT.options.kind, isAction);
}

// After a merge each project's events stay its own, so the merged program runs as the two did apart.
function renameBroadcasts(incoming: Incoming): IncomingSlot[] {
  return renameClashing(incoming, BROADCAST_NAME_SLOT.options.kind, () => true);
}

/** Paste keeps events and variables shared, as the user is working in one program; a merge keeps both programs apart (05 §11). */
export function adjustIncoming(incoming: Incoming): IncomingChanges {
  const actionSlots = renameActions(incoming);
  if (incoming.way === 'paste') return { slots: actionSlots };
  const variables = combineVariables(incoming);
  return {
    slots: [...actionSlots, ...renameBroadcasts(incoming), ...variables.slots],
    pluginData: variables.pluginData,
  };
}
