import type { EditStep, Project } from '@rbs/plugin-api';
import type { StackLayout } from './layout-types';
import { finishStep, moveStack, startStep } from './step-builder';

const TIDY_START = 40;
const TIDY_GAP = 40;
const TIDY_COLUMN_HEIGHT = 800;

/** Puts every stack in neat columns, in reading order, as one edit step (08 §7). */
export function makeTidyStep(project: Project, layouts: readonly StackLayout[]): EditStep {
  const builder = startStep(project);
  const ordered = layouts.toSorted((first, second) => first.y - second.y || first.x - second.x);
  let x = TIDY_START;
  let y = TIDY_START;
  let columnWidth = 0;
  for (const stack of ordered) {
    if (y > TIDY_START && y + stack.height > TIDY_COLUMN_HEIGHT) {
      x += columnWidth + TIDY_GAP;
      y = TIDY_START;
      columnWidth = 0;
    }
    if (stack.x !== x || stack.y !== y) moveStack(builder, stack.top, { x, y });
    y += stack.height + TIDY_GAP;
    columnWidth = Math.max(columnWidth, stack.width);
  }
  return finishStep(builder, 'editor.steps.tidy', []);
}
