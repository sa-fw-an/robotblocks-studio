import type { EditStep, Project } from '@rbs/plugin-api';
import type { StackLayout } from './layout-types';
import { finishStep, moveStack, startStep } from './step-builder';

const TIDY_START = 40;
const TIDY_GAP = 40;
const TIDY_COLUMN_HEIGHT = 800;
// Stacks whose left edges are this near stand in one column.
const SAME_COLUMN_WIDTH = 80;

/** The stacks column by column, each from top to bottom, as they stand now. */
function listByColumn(layouts: readonly StackLayout[]): StackLayout[] {
  const columns: StackLayout[][] = [];
  for (const stack of layouts.toSorted((first, second) => first.x - second.x)) {
    const column = columns.at(-1);
    const left = column?.[0]?.x ?? -Infinity;
    if (column !== undefined && stack.x - left < SAME_COLUMN_WIDTH) column.push(stack);
    else columns.push([stack]);
  }
  return columns.flatMap((column) => column.toSorted((first, second) => first.y - second.y));
}

/** Puts every stack in neat columns, as one edit step. It keeps their order, so a second time moves nothing. */
export function makeTidyStep(project: Project, layouts: readonly StackLayout[]): EditStep {
  const builder = startStep(project);
  let x = TIDY_START;
  let y = TIDY_START;
  let columnWidth = 0;
  for (const stack of listByColumn(layouts)) {
    if (y > TIDY_START && y + stack.height > TIDY_COLUMN_HEIGHT) {
      x += columnWidth + TIDY_GAP;
      y = TIDY_START;
      columnWidth = 0;
    }
    if (stack.x !== x || stack.y !== y) moveStack(builder, stack.top, { x, y });
    y += stack.height + TIDY_GAP;
    // Never narrower than what counts as one column, or the next tidy would join two of them.
    columnWidth = Math.max(columnWidth, stack.width, SAME_COLUMN_WIDTH);
  }
  return finishStep(builder, 'editor.steps.tidy', []);
}
