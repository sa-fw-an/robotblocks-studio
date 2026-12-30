import type { PointerEvent as ReactPointerEvent } from 'react';
import type { BlockId, Position } from '@rbs/plugin-api';
import type { ChangedMessage } from '@rbs/program';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { Spot } from '../spots';
import { deleteBlocks, findBlockPosition } from './block-actions';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { makeMoveStep } from './move-step';
import { listMovingIds, movingTop, projectWithoutMoving } from './moving-blocks';
import type { MovingBlocks } from './moving-blocks';
import { glideFromGhost } from './block-glide';
import { makeEmptySlotStep } from './pull-out';
import { deleteSelection, moveSelection } from './selection-actions';
import { listSelectedBlocks } from './selection';
import { findTargetsNear, makeSpotGrid } from './spot-grid';
import { findNearestTarget, placeSpots } from './spot-targets';
import { findSpots } from './spots';
import { screenToWorld } from './pan-zoom';
import type { DragState, GroupDrag } from './workspace-view';

// The snap distance is measured on screen, so it feels the same at any zoom.
const MOUSE_SNAP_DISTANCE = 30;
const TOUCH_SNAP_DISTANCE = 40;

/** Where a pointer event happened on the page. */
export function clientPoint(event: PointerEvent): Position {
  return { x: event.clientX, y: event.clientY };
}

/** True when a point of the page is over an element's area, whatever is drawn on top. */
export function isOver(element: HTMLElement | null, point: Position): boolean {
  if (element === null) return false;
  const rect = element.getBoundingClientRect();
  return (
    point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
  );
}

// The stage and a floating tool window hide what is behind them, so nothing can be dropped there.
function isOverWindow(point: Position): boolean {
  const windows = document.querySelectorAll<HTMLElement>(
    '#rbs-stage[data-covers-blocks], .rbs-tool-window[data-covers-blocks]',
  );
  return [...windows].some((element) => isOver(element, point));
}

// Where a drop puts blocks: on the workspace, where no window covers it.
function canDropAt(editor: BlockEditor, point: Position): boolean {
  return isOver(editor.elements.workspace, point) && !isOverWindow(point);
}

// Where the moving blocks' top-left corner is in the world, with the pointer at `point`.
function movingCorner(editor: BlockEditor, drag: DragState, point: Position): Position | undefined {
  if (editor.elements.workspace === null) return undefined;
  const world = screenToWorld(editor, point);
  return { x: world.x - drag.grab.x, y: world.y - drag.grab.y };
}

/** Where the pointer holds the pressed block, in world px from the drawn block's top-left corner, or top-right when mirrored. */
export function findGrab(event: ReactPointerEvent, drawn: Element, scale: number): Position {
  const rect = drawn.getBoundingClientRect();
  const across = distanceFromStart(rect, event.clientX, isRightToLeft(drawn));
  return { x: across / scale, y: (event.clientY - rect.top) / scale };
}

/** Follows the pointer at a point on the page: finds the closest valid spot, or notices the trash or palette under it. */
export function moveDrag(editor: BlockEditor, point: Position): void {
  const drag = editor.workspace.getState().drag;
  if (drag === undefined) return;
  const isOverTrash =
    isOver(editor.elements.trashButton, point) || isOver(editor.elements.palette, point);
  const corner = movingCorner(editor, drag, point);
  const zoom = editor.workspace.getState().camera.zoom;
  const reach = (drag.isTouch ? TOUCH_SNAP_DISTANCE : MOUSE_SNAP_DISTANCE) / zoom;
  const canSnap = !isOverTrash && corner !== undefined && canDropAt(editor, point);
  const target = canSnap
    ? findNearestTarget(findTargetsNear(drag.targets, corner, reach), corner, reach)
    : undefined;
  editor.workspace.setState({ drag: { ...drag, pointer: point, target, isOverTrash } });
}

type DragStart = Pick<DragState, 'moving' | 'chunk' | 'lifted' | 'grab' | 'targets' | 'group'>;

function beginDrag(editor: BlockEditor, start: DragStart, event: PointerEvent): void {
  // A drag that starts while a picker is open closes it first.
  editor.view.setState({ openPicker: undefined });
  const isTouch = event.pointerType !== 'mouse';
  const pointer = clientPoint(event);
  editor.workspace.setState({
    drag: { ...start, pointer, target: undefined, isOverTrash: false, isTouch },
    menu: undefined,
  });
  moveDrag(editor, pointer);
}

// Spots are placed on the blocks as they show while dragging, so the snap matches the picture.
function findDragSpots(
  editor: BlockEditor,
  moving: MovingBlocks,
  chunk: StackLayout,
): Pick<DragState, 'lifted' | 'targets'> {
  const project = editor.source.read();
  const lifted = projectWithoutMoving(project, moving);
  const spots = findSpots(project, editor.registry, moving, { x: 0, y: 0 });
  return { lifted, targets: makeSpotGrid(placeSpots(spots, editor.layoutsFor(lifted), chunk)) };
}

/** Starts dragging blocks. Nothing in the project changes until the drop. */
export function startDrag(
  editor: BlockEditor,
  moving: MovingBlocks,
  event: PointerEvent,
  grab: Position,
): void {
  const chunk = editor.layoutMoving(editor.source.read(), moving);
  const spots = findDragSpots(editor, moving, chunk);
  beginDrag(editor, { moving, chunk, grab, group: undefined, ...spots }, event);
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

/** Starts dragging the selected blocks `tops` together, held by the pressed block. They never snap, so there are no spots. */
export function startGroupDrag(
  editor: BlockEditor,
  held: { pressed: BlockId; tops: BlockId[] },
  event: PointerEvent,
  grab: Position,
): void {
  const moving: MovingBlocks = { kind: 'existing', block: held.pressed, justThis: false };
  const group = { tops: held.tops, from: findBlockPosition(editor, held.pressed) };
  const chunk = joinChunks(editor, group, moving);
  const lifted = editor.source.read();
  beginDrag(editor, { moving, chunk, lifted, grab, targets: makeSpotGrid([]), group }, event);
}

function dropSpot(editor: BlockEditor, drag: DragState, point: Position): Spot | undefined {
  if (drag.target !== undefined) return drag.target.spot;
  const corner = movingCorner(editor, drag, point);
  return corner === undefined
    ? undefined
    : { kind: 'newStack', x: Math.round(corner.x), y: Math.round(corner.y) };
}

// On the trash or the palette, existing blocks are deleted; new ones are just not added.
// A value pulled out of a slot is deleted from it: the slot is left empty.
function dropOnTrash(editor: BlockEditor, drag: DragState): void {
  const { moving } = drag;
  if (drag.group !== undefined) deleteSelection(editor, drag.group.tops);
  else if (moving.kind === 'existing') deleteBlocks(editor, moving.block, moving.justThis);
  else if (moving.from !== undefined) {
    editor.source.apply(makeEmptySlotStep(editor.source.read(), moving.from));
  }
}

// Each selected block moves as far as the pressed block did.
function dropGroup(editor: BlockEditor, drag: DragState, group: GroupDrag, point: Position): void {
  const corner = movingCorner(editor, drag, point);
  if (corner === undefined) return;
  moveSelection(editor, group.tops, { x: corner.x - group.from.x, y: corner.y - group.from.y });
}

// The blocks a drop moves, read before the drop: after it, the blocks below a spot hang under them too.
function listDroppedIds(editor: BlockEditor, drag: DragState): ReadonlySet<BlockId> {
  const project = editor.source.read();
  if (drag.group !== undefined) return listSelectedBlocks(project, drag.group.tops);
  return listMovingIds(project, drag.moving);
}

function dropOnWorkspace(editor: BlockEditor, drag: DragState, point: Position): void {
  if (drag.group !== undefined) {
    dropGroup(editor, drag, drag.group, point);
    return;
  }
  const spot = dropSpot(editor, drag, point);
  if (spot === undefined) return;
  const step = makeMoveStep(editor.source.read(), editor.registry, drag.moving, spot);
  if (step !== undefined) editor.source.apply(step);
}

/** Drops the blocks: one edit step, or none when they land where they were. They glide in from the ghost. */
export function endDrag(editor: BlockEditor, event: PointerEvent): void {
  const point = clientPoint(event);
  moveDrag(editor, point);
  const drag = editor.workspace.getState().drag;
  if (drag === undefined) return;
  // The drag ends before the edit, so an edit the project refuses leaves no ghost behind.
  cancelDrag(editor);
  if (drag.isOverTrash) {
    dropOnTrash(editor, drag);
    return;
  }
  // Outside the workspace or over a window the drag is cancelled, and the blocks stay where they were.
  const ghost = movingCorner(editor, drag, point);
  if (ghost !== undefined && canDropAt(editor, point)) {
    const dropped = listDroppedIds(editor, drag);
    dropOnWorkspace(editor, drag, point);
    const top = movingTop(drag.moving);
    glideFromGhost(editor.layoutsFor(editor.source.read()), { top, ids: dropped }, ghost);
  }
}

// True when a change took away or edited a held block, or the slot a held value was pulled out of.
function isHeldChanged(editor: BlockEditor, drag: DragState, change: ChangedMessage): boolean {
  const { moving, group } = drag;
  const touched = new Set([...change.added, ...change.removed, ...change.changed]);
  if (moving.kind === 'new') return moving.from !== undefined && touched.has(moving.from.block);
  const tops = group?.tops ?? [moving.block];
  // A block that goes from inside the held ones changes the block that held it.
  if (tops.some((top) => touched.has(top))) return true;
  return [...listDroppedIds(editor, drag)].some((id) => touched.has(id));
}

/** Keeps a drag going when the project changes elsewhere, with its spots found again. It ends when a held block changed. */
export function followChange(editor: BlockEditor, change: ChangedMessage): void {
  const drag = editor.workspace.getState().drag;
  if (drag === undefined) return;
  if (isHeldChanged(editor, drag, change)) {
    cancelDrag(editor);
    return;
  }
  const { moving, chunk, group } = drag;
  const found =
    group === undefined
      ? findDragSpots(editor, moving, chunk)
      : {
          lifted: editor.source.read(),
          group: { ...group, from: findBlockPosition(editor, movingTop(moving)) },
        };
  editor.workspace.setState({ drag: { ...drag, ...found } });
  moveDrag(editor, drag.pointer);
}

export function cancelDrag(editor: BlockEditor): void {
  editor.workspace.setState({ drag: undefined });
}
