import { isList } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { HIGHEST_SEMITONE } from './marks';
import type { Marks } from './marks';

/** The marks as the tool window keeps them for its tool block until it opens again. A rest is kept as ''. */
export function marksToSave(marks: Marks): PlainValue {
  return marks.map((mark) => mark ?? '');
}

function isRow(mark: PlainValue): mark is number {
  return (
    typeof mark === 'number' && Number.isInteger(mark) && mark >= 0 && mark <= HIGHEST_SEMITONE
  );
}

// Kept data comes back from the user's settings, so each mark is checked before it is used.
/** The kept marks, when there are as many steps as the tool block has now; else undefined. */
export function restoreMarks(kept: PlainValue | undefined, stepCount: number): Marks | undefined {
  if (!isList(kept) || kept.length !== stepCount) return undefined;
  if (!kept.every((mark) => mark === '' || isRow(mark))) return undefined;
  return kept.map((mark) => (isRow(mark) ? mark : undefined));
}
