import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { StackLayout } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import type { SpotGrid } from './spot-grid';
import type { SpotTarget } from './spot-targets';

// Zoom goes from 25% to 300%.
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3;
// The block size setting raises the 100% size by these.
const BLOCK_SCALES: Record<string, number> = { normal: 1, large: 1.25, 'extra-large': 1.5 };

/** Pan and zoom. A world point shows on screen at `world * zoom + (x, y)`, inside the workspace. */
export type Camera = { x: number; y: number; zoom: number };

/** A drag in progress. It lives only in the view: the project changes on the drop, as one edit step. */
export type DragState = {
  moving: MovingBlocks;
  // The moving blocks laid out on their own, at 0, 0.
  chunk: StackLayout;
  // The project with the moving blocks lifted out, as the workspace shows it away from any spot.
  lifted: Project;
  // From the moving blocks' top-left corner to the pointer, in world px.
  grab: Position;
  // The pointer on the page, in screen px.
  pointer: Position;
  targets: SpotGrid;
  target: SpotTarget | undefined;
  isOverTrash: boolean;
  isTouch: boolean;
  group: GroupDrag | undefined;
};

/** Several selected blocks moving together: their tops, and the pressed block's world position. */
export type GroupDrag = { tops: BlockId[]; from: Position };

/** The selection box being drawn, between two points on the page. */
export type SelectionBox = { from: Position; to: Position };

/** The open block menu, or the workspace menu, at a point on the page. */
type MenuState =
  | { kind: 'block'; block: BlockId; at: Position }
  | { kind: 'workspace'; at: Position; world: Position };

/** The workspace's own view state: memory only, never in the project, never undone. */
type WorkspaceView = {
  camera: Camera;
  // The zoom that counts as 100%: 1, or more when the block size setting is large.
  blockScale: number;
  drag: DragState | undefined;
  menu: MenuState | undefined;
  helpBlock: BlockId | undefined;
  // The help page open in the Guide, kept while the Guide is closed, so it opens again where the reader was.
  guidePage: string | undefined;
  // A block whose "belongs inside" badge was tapped, so its message shows.
  warningBlock: BlockId | undefined;
  isTrashOpen: boolean;
  // The block whose stack the "Save to My Blocks" form is naming.
  savingBlock: BlockId | undefined;
  // The last copy as fragment text, for when the browser blocks the system clipboard.
  clipboard: string | undefined;
  // Select mode, from the Select button: a tap selects and a drag on empty space draws a box.
  isSelecting: boolean;
  selectionBox: SelectionBox | undefined;
  // Hide blocks: every block is out of sight, to perform or look at the drawing.
  isHidingBlocks: boolean;
};

export type WorkspaceViewStore = StoreApi<WorkspaceView>;

export function makeWorkspaceView(): WorkspaceViewStore {
  return createStore<WorkspaceView>()(() => ({
    camera: { x: 0, y: 0, zoom: 1 },
    blockScale: 1,
    drag: undefined,
    menu: undefined,
    helpBlock: undefined,
    guidePage: undefined,
    warningBlock: undefined,
    isTrashOpen: false,
    savingBlock: undefined,
    clipboard: undefined,
    isSelecting: false,
    selectionBox: undefined,
    isHidingBlocks: false,
  }));
}

/** The zoom, kept between 25% and 300%. */
export function limitZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Zooms so the world point under `around` (workspace px) stays where it is. */
export function zoomAround(camera: Camera, around: Position, zoom: number): Camera {
  const newZoom = limitZoom(zoom);
  const worldX = (around.x - camera.x) / camera.zoom;
  const worldY = (around.y - camera.y) / camera.zoom;
  return { x: around.x - worldX * newZoom, y: around.y - worldY * newZoom, zoom: newZoom };
}

/** The world point under a point in the workspace (workspace px). */
export function toWorld(camera: Camera, point: Position): Position {
  return { x: (point.x - camera.x) / camera.zoom, y: (point.y - camera.y) / camera.zoom };
}

/** Follows the block size setting live: the view zooms by the change, so blocks show at the new size. */
export function changeBlockSize(workspace: WorkspaceViewStore, blockSize: string): void {
  const { camera, blockScale } = workspace.getState();
  const newScale = BLOCK_SCALES[blockSize] ?? 1;
  if (newScale === blockScale) return;
  const zoom = (camera.zoom * newScale) / blockScale;
  workspace.setState({ blockScale: newScale, camera: zoomAround(camera, { x: 0, y: 0 }, zoom) });
}
