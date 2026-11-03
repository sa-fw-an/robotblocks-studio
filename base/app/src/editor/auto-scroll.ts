import { useCallback } from 'react';
import type { Position } from '@rbs/plugin-api';
import { useScreenFrames } from '../screen-frames';
import type { BlockEditor } from './block-editor';
import { moveDrag } from './drag-control';
import { panView } from './pan-zoom';

// Within this many screen px of a workspace edge, a drag pans the view (08 §6.5).
const EDGE_SIZE = 40;
// How far the view pans in one screen frame with the pointer right at the edge, in screen px.
const FASTEST_STEP = 12;

type Edges = { left: number; top: number; right: number; bottom: number };

// Toward the start edge the view moves forward, toward the end edge back; faster the closer the pointer is.
function stepAlong(fromStart: number, fromEnd: number): number {
  if (fromStart < EDGE_SIZE) return FASTEST_STEP * (1 - fromStart / EDGE_SIZE);
  if (fromEnd < EDGE_SIZE) return -FASTEST_STEP * (1 - fromEnd / EDGE_SIZE);
  return 0;
}

/** How far the view pans in one frame, in screen px, for a drag with the pointer at `point`. None outside the workspace. */
export function autoScrollStep(workspace: Edges, point: Position): Position {
  const isInside =
    point.x >= workspace.left &&
    point.x <= workspace.right &&
    point.y >= workspace.top &&
    point.y <= workspace.bottom;
  if (!isInside) return { x: 0, y: 0 };
  return {
    x: stepAlong(point.x - workspace.left, workspace.right - point.x),
    y: stepAlong(point.y - workspace.top, workspace.bottom - point.y),
  };
}

/** Called each screen frame: while blocks are dragged near a workspace edge, the view pans that way (08 §6.5). */
export function scrollWhileDragging(editor: BlockEditor): void {
  const drag = editor.workspace.getState().drag;
  const workspace = editor.elements.workspace;
  // Over the trash button, in the workspace's corner, the blocks are about to be deleted, not moved.
  if (drag === undefined || drag.isOverTrash || workspace === null) return;
  const step = autoScrollStep(workspace.getBoundingClientRect(), drag.pointer);
  if (step.x === 0 && step.y === 0) return;
  panView(editor, step);
  // The pointer stays still while the blocks under it move, so the closest spot is found again.
  moveDrag(editor, drag.pointer);
}

/** Pans the view a little each screen frame while blocks are dragged near a workspace edge. */
export function useAutoScroll(editor: BlockEditor): void {
  const scroll = useCallback(() => {
    scrollWhileDragging(editor);
  }, [editor]);
  useScreenFrames(scroll);
}
