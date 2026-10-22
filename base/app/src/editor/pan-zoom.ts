import type { BlockId, Position } from '@rbs/plugin-api';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { BlockEditor } from './block-editor';
import { limitZoom, toWorld, zoomAround } from './workspace-view';
import type { Camera } from './workspace-view';

const WHEEL_ZOOM_SPEED = 0.01;
const BUTTON_ZOOM_STEP = 1.25;
const HOME_MARGIN = 40;
const SHOW_MARGIN = 40;

/** The pointers down on empty workspace, and the pinch they make when there are two (08 §13.1). */
export type Gesture = {
  pointers: Map<number, Position>;
  pinch: { distance: number; middle: Position; camera: Camera } | undefined;
};

export function makeGesture(): Gesture {
  return { pointers: new Map(), pinch: undefined };
}

function setCamera(editor: BlockEditor, camera: Camera): void {
  editor.workspace.setState({ camera });
}

// A point on the page, as px inside the workspace. A right-to-left workspace is mirrored, so x runs from its right edge (08 §4.3).
function inWorkspace(editor: BlockEditor, point: Position): Position {
  const workspace = editor.elements.workspace;
  if (workspace === null) return point;
  const rect = workspace.getBoundingClientRect();
  const x = distanceFromStart(rect, point.x, isRightToLeft(workspace));
  return { x, y: point.y - rect.top };
}

// How far the view moves for a move across the page: the other way when the workspace is mirrored.
function acrossView(editor: BlockEditor, moveX: number): number {
  return isRightToLeft(editor.elements.workspace) ? -moveX : moveX;
}

/** The world point under a point on the page. */
export function screenToWorld(editor: BlockEditor, point: Position): Position {
  return toWorld(editor.workspace.getState().camera, inWorkspace(editor, point));
}

/** Pans by how far the pointer moved. Only while one finger is down: two fingers pinch instead. */
export function panBy(editor: BlockEditor, gesture: Gesture, moved: Position): void {
  if (gesture.pointers.size > 1) return;
  const camera = editor.workspace.getState().camera;
  setCamera(editor, {
    ...camera,
    x: camera.x + acrossView(editor, moved.x),
    y: camera.y + moved.y,
  });
}

function twoPointers(gesture: Gesture): [Position, Position] | undefined {
  const [first, second] = [...gesture.pointers.values()];
  return first === undefined || second === undefined ? undefined : [first, second];
}

/** Starts a pinch when a second finger touches empty workspace (08 §13.1). */
export function startPinch(editor: BlockEditor, gesture: Gesture): void {
  const pair = twoPointers(gesture);
  if (pair === undefined) return;
  const [first, second] = pair;
  const middle = inWorkspace(editor, { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 });
  const distance = Math.hypot(first.x - second.x, first.y - second.y);
  gesture.pinch = { distance, middle, camera: editor.workspace.getState().camera };
}

/** Two fingers zoom and pan at the same time (08 §13.1). */
export function movePinch(editor: BlockEditor, gesture: Gesture): void {
  const pair = twoPointers(gesture);
  if (pair === undefined || gesture.pinch === undefined) return;
  const [first, second] = pair;
  const { distance, middle, camera } = gesture.pinch;
  const scale = Math.hypot(first.x - second.x, first.y - second.y) / distance;
  const zoomed = zoomAround(camera, middle, camera.zoom * scale);
  const now = inWorkspace(editor, { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 });
  setCamera(editor, { ...zoomed, x: zoomed.x + now.x - middle.x, y: zoomed.y + now.y - middle.y });
}

/** Ctrl/Cmd + wheel, or a trackpad pinch, zooms around the pointer; the plain wheel pans (08 §7). */
export function turnWheel(editor: BlockEditor, event: WheelEvent): void {
  event.preventDefault();
  const camera = editor.workspace.getState().camera;
  if (event.ctrlKey || event.metaKey) {
    const around = inWorkspace(editor, { x: event.clientX, y: event.clientY });
    setCamera(
      editor,
      zoomAround(camera, around, camera.zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED)),
    );
    return;
  }
  setCamera(editor, {
    ...camera,
    x: camera.x - acrossView(editor, event.deltaX),
    y: camera.y - event.deltaY,
  });
}

function zoomAroundMiddle(editor: BlockEditor, zoom: number): void {
  const rect = editor.elements.workspace?.getBoundingClientRect();
  const middle = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
  setCamera(editor, zoomAround(editor.workspace.getState().camera, middle, zoom));
}

/** The zoom buttons and keys zoom around the middle of the workspace (08 §7). */
export function zoomStep(editor: BlockEditor, isIn: boolean): void {
  const camera = editor.workspace.getState().camera;
  zoomAroundMiddle(editor, isIn ? camera.zoom * BUTTON_ZOOM_STEP : camera.zoom / BUTTON_ZOOM_STEP);
}

/** Back to 100%, around the middle. 100% is larger when the block size setting is (08 §7, §13.2). */
export function resetZoom(editor: BlockEditor): void {
  zoomAroundMiddle(editor, editor.workspace.getState().blockScale);
}

/** Moves the view by screen px, keeping the zoom and the keyboard focus (08 §13.3 "Alt + arrows"). */
export function panView(editor: BlockEditor, moved: Position): void {
  const camera = editor.workspace.getState().camera;
  setCamera(editor, { ...camera, x: camera.x + moved.x, y: camera.y + moved.y });
}

/** Home fits all blocks on screen, never zooming out past 25%. An empty project goes back to the start at 100% (08 §7). */
export function goHome(editor: BlockEditor): void {
  const layouts = editor.layoutsFor(editor.source.read());
  const rect = editor.elements.workspace?.getBoundingClientRect();
  const fullSize = editor.workspace.getState().blockScale;
  if (layouts.length === 0 || rect === undefined) {
    setCamera(editor, { x: 0, y: 0, zoom: fullSize });
    return;
  }
  const left = Math.min(...layouts.map((stack) => stack.x));
  const top = Math.min(...layouts.map((stack) => stack.y));
  const right = Math.max(...layouts.map((stack) => stack.x + stack.width));
  const bottom = Math.max(...layouts.map((stack) => stack.y + stack.height));
  const fit = Math.min(
    (rect.width - 2 * HOME_MARGIN) / (right - left),
    (rect.height - 2 * HOME_MARGIN) / (bottom - top),
  );
  const zoom = limitZoom(Math.min(fullSize, fit));
  setCamera(editor, { x: HOME_MARGIN - left * zoom, y: HOME_MARGIN - top * zoom, zoom });
}

/** Pans so a block is on screen when it is not, keeping the zoom. Off-screen blocks are not drawn (08 §15). */
export function panToBlock(editor: BlockEditor, block: BlockId): void {
  const rect = editor.elements.workspace?.getBoundingClientRect();
  const stack = editor
    .layoutsFor(editor.source.read())
    .find((layout) => layout.boxes.some((box) => box.id === block));
  const box = stack?.boxes.find((candidate) => candidate.id === block);
  if (rect === undefined || stack === undefined || box === undefined) return;
  const camera = editor.workspace.getState().camera;
  const left = (stack.x + box.x) * camera.zoom + camera.x;
  const top = (stack.y + box.y) * camera.zoom + camera.y;
  const isShown =
    left >= 0 &&
    top >= 0 &&
    left + box.width * camera.zoom <= rect.width &&
    top + box.height * camera.zoom <= rect.height;
  if (isShown) return;
  setCamera(editor, {
    ...camera,
    x: camera.x + SHOW_MARGIN - left,
    y: camera.y + SHOW_MARGIN - top,
  });
}
