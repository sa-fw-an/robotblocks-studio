import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { hasStairAt, isInRange } from './stairs';
import type { Stair } from './stairs';

/** Where kept stairs belong: a project, and the tool block in it, or '' when the window opened from Settings. */
export type StairsPlace = { project: string; from: string };

// Only the newest are kept, so the setting stays small.
const KEPT_STAIRCASES = 20;

function isAt(kept: PlainValue, place: StairsPlace): boolean {
  return isPlainObject(kept) && kept.project === place.project && kept.from === place.from;
}

/** The stairs the tool added, as the window keeps them until it opens again: in the order they were added, this place's first. */
export function stairsToSave(
  saved: PlainValue | undefined,
  place: StairsPlace,
  added: readonly Stair[],
): PlainValue {
  const others = isList(saved) ? saved.filter((kept) => !isAt(kept, place)) : [];
  const stairs = added.map(({ fromHz, top, bottom }) => ({ fromHz, top, bottom }));
  return [{ ...place, added: stairs }, ...others].slice(0, KEPT_STAIRCASES);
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

/** The stairs added for this place, in the order they were added, when each still grows from a stair of the tool block; else none. */
export function restoreAdded(
  saved: PlainValue | undefined,
  place: StairsPlace,
  setup: readonly Stair[],
): Stair[] {
  const kept = isList(saved) ? saved.find((staircase) => isAt(staircase, place)) : undefined;
  if (!isPlainObject(kept) || !isList(kept.added)) return [];
  const added = kept.added.map((stair) => readStair(stair, setup));
  return added.every((stair) => stair !== undefined) ? added : [];
}
