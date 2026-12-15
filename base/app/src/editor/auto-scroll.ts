import { useEffect } from 'react';
import type { Position } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { moveDrag } from './drag-control';
import { panView } from './pan-zoom';

// Within this many screen px of a workspace edge, a drag pans the view.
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

function isInside(workspace: Edges, point: Position): boolean {
  return (
    point.x >= workspace.left &&
    point.x <= workspace.right &&
    point.y >= workspace.top &&
    point.y <= workspace.bottom
  );
}

/** How far the view pans in one frame, in screen px, for a drag with the pointer at `point`. None outside the workspace. */
export function autoScrollStep(workspace: Edges, point: Position): Position {
  if (!isInside(workspace, point)) return { x: 0, y: 0 };
  return {
    x: stepAlong(point.x - workspace.left, workspace.right - point.x),
    y: stepAlong(point.y - workspace.top, workspace.bottom - point.y),
  };
}

// A drag from the palette comes in across an edge, so it pans only once its pointer has been away from
// every edge. Each move makes a new drag state, but one drag keeps its `moving` blocks.
type AutoScroll = { moving: object | undefined; isArmed: boolean };

/** Called each screen frame: while blocks are dragged near a workspace edge, the view pans that way. */
export function scrollWhileDragging(editor: BlockEditor, state: AutoScroll): void {
  const drag = editor.workspace.getState().drag;
  const workspace = editor.elements.workspace;
  if (drag?.moving !== state.moving) Object.assign(state, { moving: drag?.moving, isArmed: false });
  // Over the trash button, in the workspace's corner, the blocks are about to be deleted, not moved.
  if (drag === undefined || drag.isOverTrash || workspace === null) return;
  const edges = workspace.getBoundingClientRect();
  const step = autoScrollStep(edges, drag.pointer);
  if (step.x === 0 && step.y === 0) {
    state.isArmed = isInside(edges, drag.pointer);
    return;
  }
  if (!state.isArmed) return;
  panView(editor, step);
  // The pointer stays still while the blocks under it move, so the closest spot is found again.
  moveDrag(editor, drag.pointer);
}

/** Pans the view a little each screen frame while blocks are dragged near a workspace edge.
 * The frames run only while a drag is on. */
export function useAutoScroll(editor: BlockEditor): void {
  useEffect(() => {
    const state: AutoScroll = { moving: undefined, isArmed: false };
    let frame: number | undefined;
    function onFrame(): void {
      scrollWhileDragging(editor, state);
      frame = requestAnimationFrame(onFrame);
    }
    function stopFrames(): void {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
    }
    const stopListening = editor.workspace.subscribe((workspace) => {
      if (workspace.drag === undefined) stopFrames();
      else if (frame === undefined) frame = requestAnimationFrame(onFrame);
    });
    return () => {
      stopListening();
      stopFrames();
    };
  }, [editor]);
}
