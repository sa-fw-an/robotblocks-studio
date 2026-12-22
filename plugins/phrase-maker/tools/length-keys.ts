import type { KeyboardEvent } from 'react';
import { stepLength } from '../column-edits';
import type { Grid } from '../grid';

const LONGER_KEY = '+';
// The + key without Shift, on many keyboards.
const LONGER_KEY_ALONE = '=';
const SHORTER_KEY = '-';

/** The + and - keys on a cell or a note value make that note one note value longer or shorter. */
export function changeLengthByKey(
  event: KeyboardEvent,
  { grid, onChange }: { grid: Grid; onChange: (grid: Grid) => void },
  column: number,
): void {
  // With Ctrl or Cmd these keys zoom the page.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const isLonger = event.key === LONGER_KEY || event.key === LONGER_KEY_ALONE;
  if (!isLonger && event.key !== SHORTER_KEY) return;
  event.preventDefault();
  onChange(stepLength(grid, column, isLonger));
}
