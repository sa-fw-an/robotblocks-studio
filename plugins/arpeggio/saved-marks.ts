import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { HIGHEST_SEMITONE } from './marks';
import type { Marks } from './marks';

/** Where kept marks belong: a project, and the tool block in it, or '' when the window opened from Settings. */
export type MarksPlace = { project: string; from: string };

// Only the newest are kept, so the setting stays small.
const KEPT_GRIDS = 20;

function isAt(kept: PlainValue, place: MarksPlace): boolean {
  return isPlainObject(kept) && kept.project === place.project && kept.from === place.from;
}

/** The marks the window keeps until it opens again: these first, in place of the ones kept before for their place. A rest is kept as ''. */
export function marksToSave(
  saved: PlainValue | undefined,
  place: MarksPlace,
  marks: Marks,
): PlainValue {
  const others = isList(saved) ? saved.filter((kept) => !isAt(kept, place)) : [];
  const kept = { ...place, marks: marks.map((mark) => mark ?? '') };
  return [kept, ...others].slice(0, KEPT_GRIDS);
}

function isRow(mark: PlainValue): mark is number {
  return (
    typeof mark === 'number' && Number.isInteger(mark) && mark >= 0 && mark <= HIGHEST_SEMITONE
  );
}

// Kept data comes back from the user's settings, so each mark is checked before it is used.
/** The marks kept for this place, when there are as many steps as the tool block has now; else undefined. */
export function restoreMarks(
  saved: PlainValue | undefined,
  place: MarksPlace,
  stepCount: number,
): Marks | undefined {
  const kept = isList(saved) ? saved.find((grid) => isAt(grid, place)) : undefined;
  if (!isPlainObject(kept) || !isList(kept.marks) || kept.marks.length !== stepCount)
    return undefined;
  const marks = kept.marks.map((mark) => (isRow(mark) ? mark : undefined));
  const isEachRead = kept.marks.every((mark) => mark === '' || isRow(mark));
  return isEachRead ? marks : undefined;
}
