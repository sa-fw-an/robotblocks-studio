import type { PointerEvent as ReactPointerEvent } from 'react';
import type { BlockId, Position } from '@rbs/plugin-api';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { Spot } from '../spots';
import { deleteBlocks, findBlockPosition } from './block-actions';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { makeMoveStep } from './move-step';
import type { MovingBlocks } from './moving-blocks';
import { deleteSelection, moveSelection } from './selection-actions';
import { findTargetsNear, makeSpotGrid } from './spot-grid';
import { findNearestTarget, placeSpots } from './spot-targets';
import { findSpots } from './spots';
import { screenToWorld } from './pan-zoom';
import type { DragState, GroupDrag } from './workspace-view';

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

/** Where the pointer holds the pressed block, in world px from the drawn block's top-left corner, or top-right when mirrored (08 §4.3). */
export function findGrab(event: ReactPointerEvent, drawn: Element, scale: number): Position {
  const rect = drawn.getBoundingClientRect();
  const across = distanceFromStart(rect, event.clientX, isRightToLeft(drawn));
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

type DragStart = Pick<DragState, 'moving' | 'chunk' | 'grab' | 'targets' | 'group'>;

function beginDrag(editor: BlockEditor, start: DragStart, event: PointerEvent): void {
  // A drag that starts while a picker is open closes it first (08 §16).
  editor.view.setState({ openPicker: undefined });
  const isTouch = event.pointerType !== 'mouse';
  const pointer = clientPoint(event);
  editor.workspace.setState({
    drag: { ...start, pointer, target: undefined, isOverTrash: false, isTouch },
    menu: undefined,
  });
  moveDrag(editor, event);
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
  beginDrag(editor, { moving, chunk, grab, targets, group: undefined }, event);
}

// The ghost of several selected blocks: each one's boxes, placed around the pressed block's corner.
// The ghost draws only the boxes, so the rest is the pressed block's own layout.
function joinChunks(editor: BlockEditor, group: GroupDrag, pressed: MovingBlocks): StackLayout {
  const project = editor.source.read();
  const boxes = group.tops.flatMap((top) => {
    const chunk = editor.layoutMoving(project, { kind: 'existing', block: top, justThis: false });
    const at = findBlockPosition(editor, top);
    const shift = { x: at.x - group.from.x, y: at.y - group.from.y };
    return chunk.boxes.map((box) => ({ ...box, x: box.x + shift.x, y: box.y + shift.y }));
  });
  return { ...editor.layoutMoving(project, pressed), boxes };
}

/** Starts dragging the selected blocks `tops` together, held by the pressed block. They never snap, so there are no spots (08 §8). */
export function startGroupDrag(
  editor: BlockEditor,
  held: { pressed: BlockId; tops: BlockId[] },
  event: PointerEvent,
  grab: Position,
): void {
  const moving: MovingBlocks = { kind: 'existing', block: held.pressed, justThis: false };
  const group = { tops: held.tops, from: findBlockPosition(editor, held.pressed) };
  const chunk = joinChunks(editor, group, moving);
  beginDrag(editor, { moving, chunk, grab, targets: makeSpotGrid([]), group }, event);
}

function dropSpot(editor: BlockEditor, drag: DragState, point: Position): Spot | undefined {
  if (drag.target !== undefined) return drag.target.spot;
  const corner = movingCorner(editor, drag, point);
  return corner === undefined
    ? undefined
    : { kind: 'newStack', x: Math.round(corner.x), y: Math.round(corner.y) };
}

// On the trash or the palette, existing blocks are deleted; new ones are just not added (08 §6.4).
function dropOnTrash(editor: BlockEditor, drag: DragState): void {
  if (drag.group !== undefined) deleteSelection(editor, drag.group.tops);
  else if (drag.moving.kind === 'existing') {
    deleteBlocks(editor, drag.moving.block, drag.moving.justThis);
  }
}

// Each selected block moves as far as the pressed block did (08 §8).
function dropGroup(editor: BlockEditor, drag: DragState, group: GroupDrag, point: Position): void {
  const corner = movingCorner(editor, drag, point);
  if (corner === undefined) return;
  moveSelection(editor, group.tops, { x: corner.x - group.from.x, y: corner.y - group.from.y });
}

/** Drops the blocks: one edit step, or none when they land where they were (08 §6.4). */
export function endDrag(editor: BlockEditor, event: PointerEvent): void {
  moveDrag(editor, event);
  const drag = editor.workspace.getState().drag;
  editor.workspace.setState({ drag: undefined });
  if (drag === undefined) return;
  const point = clientPoint(event);
  if (drag.isOverTrash) {
    dropOnTrash(editor, drag);
    return;
  }
  // Outside the workspace the drag is cancelled, and the blocks stay where they were (08 §6.4).
  if (!isOver(editor.elements.workspace, point)) return;
  if (drag.group !== undefined) {
    dropGroup(editor, drag, drag.group, point);
    return;
  }
  const spot = dropSpot(editor, drag, point);
  if (spot === undefined) return;
  const step = makeMoveStep(editor.source.read(), editor.registry, drag.moving, spot);
  if (step !== undefined) editor.source.apply(step);
}

export function cancelDrag(editor: BlockEditor): void {
  editor.workspace.setState({ drag: undefined });
}
