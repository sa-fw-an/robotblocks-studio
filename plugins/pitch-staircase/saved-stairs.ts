import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { hasStairAt, isInRange } from './stairs';
import type { Stair } from './stairs';

/** The stairs the tool added, as the window keeps them for its tool block until it opens again: in the order they were added. */
export function stairsToSave(added: readonly Stair[]): PlainValue {
  return added.map(({ fromHz, top, bottom }) => ({ fromHz, top, bottom }));
}

function isCount(value: PlainValue | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// Kept data comes back from the user's settings, so each stair is checked before it is used:
// it must grow from a stair the tool block still gives.
function readStair(kept: PlainValue, setup: readonly Stair[]): Stair | undefined {
  if (!isPlainObject(kept) || typeof kept.fromHz !== 'number') return undefined;
  const { fromHz, top, bottom } = kept;
  if (!isCount(top) || !isCount(bottom) || !hasStairAt(setup, fromHz)) return undefined;
  const stair = { hz: fromHz * (top / bottom), fromHz, top, bottom };
  return isInRange(stair) ? stair : undefined;
}

/** The kept stairs, in the order they were added, when each still grows from a stair of the tool block; else none. */
export function restoreAdded(kept: PlainValue | undefined, setup: readonly Stair[]): Stair[] {
  if (!isList(kept)) return [];
  const added = kept.map((stair) => readStair(stair, setup));
  return added.every((stair) => stair !== undefined) ? added : [];
}
