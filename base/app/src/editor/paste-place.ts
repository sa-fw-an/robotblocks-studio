import type { BlockId, EditStep, Position, ProjectBlock, Stack } from '@rbs/plugin-api';
import { areaAround, stackArea } from './area';
import { findClearView } from './block-in-view';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { findOpenPlace } from './open-place';
import type { Size } from './workspace-size';
import { toWorld } from './workspace-view';

// The new stacks of a paste, laid out where the step puts them.
function layoutsOf(editor: BlockEditor, step: EditStep): StackLayout[] {
  const project = editor.source.read();
  const blocks: Record<BlockId, ProjectBlock> = {};
  const stacks: Stack[] = [];
  for (const change of step.changes) {
    if (change.kind === 'addBlock') blocks[change.id] = change.block;
    if (change.kind === 'addStack') stacks.push(change.stack);
  }
  return stacks.map(({ top, x, y }) => ({
    ...editor.layoutMoving(project, { kind: 'new', top, blocks }),
    x,
    y,
  }));
}

// Blocks of this size sit in the middle of what shows, or from its start when they are bigger.
function findMiddlePlace(editor: BlockEditor, size: Size): Position {
  const clear = findClearView(editor) ?? { left: 0, top: 0, right: 0, bottom: 0 };
  const { camera } = editor.workspace.getState();
  const start = toWorld(camera, { x: clear.left, y: clear.top });
  const end = toWorld(camera, { x: clear.right, y: clear.bottom });
  return {
    x: Math.round(Math.max(start.x, (start.x + end.x - size.width) / 2)),
    y: Math.round(Math.max(start.y, (start.y + end.y - size.height) / 2)),
  };
}

/** The paste step with its stacks moved together to `at`, or to the middle of what shows, and down past any stack there. */
export function placePaste(
  editor: BlockEditor,
  step: EditStep,
  at: Position | undefined,
): EditStep {
  const areas = layoutsOf(editor, step).map(stackArea);
  if (areas.length === 0) return step;
  const all = areaAround(areas);
  const size = { width: all.right - all.left, height: all.bottom - all.top };
  const stacks = editor.layoutsFor(editor.source.read());
  const place = findOpenPlace(stacks, at ?? findMiddlePlace(editor, size), size);
  const by = { x: place.x - all.left, y: place.y - all.top };
  return {
    ...step,
    changes: step.changes.map((change) =>
      change.kind === 'addStack'
        ? {
            ...change,
            stack: { ...change.stack, x: change.stack.x + by.x, y: change.stack.y + by.y },
          }
        : change,
    ),
  };
}
