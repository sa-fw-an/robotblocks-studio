import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Position } from '@rbs/plugin-api';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { Spot } from '../spots';
import { deleteBlocks } from './block-actions';
import type { BlockEditor } from './block-editor';
import { makeMoveStep } from './move-step';
import type { MovingBlocks } from './moving-blocks';
import { findTargetsNear, makeSpotGrid } from './spot-grid';
import { findNearestTarget, placeSpots } from './spot-targets';
import { findSpots } from './spots';
import { screenToWorld } from './pan-zoom';
import type { DragState } from './workspace-view';

// The snap distance is measured on screen, so it feels the same at any zoom (08 §6.2).
const MOUSE_SNAP_DISTANCE = 30;
const TOUCH_SNAP_DISTANCE = 40;

function clientPoint(event: PointerEvent): Position {
  return { x: event.clientX, y: event.clientY };
}

function isOver(element: HTMLElement | null, point: Position): boolean {
  if (element === null) return false;
  const rect = element.getBoundingClientRect();
  return (
    point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
  );
}

// Where the moving blocks' top-left corner is in the world, with the pointer at `point`.
function movingCorner(editor: BlockEditor, drag: DragState, point: Position): Position | undefined {
  if (editor.elements.workspace === null) return undefined;
  const world = screenToWorld(editor, point);
  return { x: world.x - drag.grab.x, y: world.y - drag.grab.y };
}

/** Where the pointer holds the pressed block, in world px from the block's top-left corner, or top-right when mirrored (08 §4.3). */
export function findGrab(event: ReactPointerEvent, scale: number): Position {
  const rect = event.currentTarget.getBoundingClientRect();
  const across = distanceFromStart(rect, event.clientX, isRightToLeft(event.currentTarget));
  return { x: across / scale, y: (event.clientY - rect.top) / scale };
}

/** Follows the pointer: finds the closest valid spot, or notices the trash or palette under it (08 §6.2, §6.3). */
export function moveDrag(editor: BlockEditor, event: PointerEvent): void {
  const drag = editor.workspace.getState().drag;
  if (drag === undefined) return;
  const point = clientPoint(event);
  const isOverTrash =
    isOver(editor.elements.trashButton, point) || isOver(editor.elements.palette, point);
  const corner = movingCorner(editor, drag, point);
  const zoom = editor.workspace.getState().camera.zoom;
  const reach = (drag.isTouch ? TOUCH_SNAP_DISTANCE : MOUSE_SNAP_DISTANCE) / zoom;
  const canSnap = !isOverTrash && corner !== undefined && isOver(editor.elements.workspace, point);
  const target = canSnap
    ? findNearestTarget(findTargetsNear(drag.targets, corner, reach), corner, reach)
    : undefined;
  editor.workspace.setState({ drag: { ...drag, pointer: point, target, isOverTrash } });
}

/** Starts dragging blocks. Nothing in the project changes until the drop (08 §3). */
export function startDrag(
  editor: BlockEditor,
  moving: MovingBlocks,
  event: PointerEvent,
  grab: Position,
): void {
  const project = editor.source.read();
  const chunk = editor.layoutMoving(project, moving);
  const spots = findSpots(project, editor.registry, moving, { x: 0, y: 0 });
  const targets = makeSpotGrid(placeSpots(spots, editor.layoutsFor(project), chunk));
  // A drag that starts while a picker is open closes it first (08 §16).
  editor.view.setState({ openPicker: undefined });
  const isTouch = event.pointerType !== 'mouse';
  const pointer = clientPoint(event);
  editor.workspace.setState({
    drag: { moving, chunk, grab, pointer, targets, target: undefined, isOverTrash: false, isTouch },
    menu: undefined,
  });
  moveDrag(editor, event);
}

function dropSpot(editor: BlockEditor, drag: DragState, point: Position): Spot | undefined {
  if (drag.target !== undefined) return drag.target.spot;
  const corner = movingCorner(editor, drag, point);
  return corner === undefined
    ? undefined
    : { kind: 'newStack', x: Math.round(corner.x), y: Math.round(corner.y) };
}

/** Drops the blocks: one edit step, or none when they land where they were (08 §6.4). */
export function endDrag(editor: BlockEditor, event: PointerEvent): void {
  moveDrag(editor, event);
  const drag = editor.workspace.getState().drag;
  editor.workspace.setState({ drag: undefined });
  if (drag === undefined) return;
  const point = clientPoint(event);
  // On the trash or the palette, existing blocks are deleted; new ones are just not added (08 §6.4).
  if (drag.isOverTrash) {
    if (drag.moving.kind === 'existing')
      deleteBlocks(editor, drag.moving.block, drag.moving.justThis);
    return;
  }
  // Outside the workspace the drag is cancelled, and the blocks stay where they were (08 §6.4).
  if (!isOver(editor.elements.workspace, point)) return;
  const spot = dropSpot(editor, drag, point);
  if (spot === undefined) return;
  const step = makeMoveStep(editor.source.read(), editor.registry, drag.moving, spot);
  if (step !== undefined) editor.source.apply(step);
}

export function cancelDrag(editor: BlockEditor): void {
  editor.workspace.setState({ drag: undefined });
}
