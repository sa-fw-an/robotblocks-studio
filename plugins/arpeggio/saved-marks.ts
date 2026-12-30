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

// Kept data comes from a project file, so each mark is checked before it is used.
/** The kept marks for the steps the tool block has now. A step with none starts empty. */
export function restoreMarks(kept: PlainValue | undefined, stepCount: number): Marks {
  const marks = isList(kept) ? kept : [];
  return Array.from({ length: stepCount }, (_none, step) => {
    const mark = marks[step];
    return mark !== undefined && isRow(mark) ? mark : undefined;
  });
}
