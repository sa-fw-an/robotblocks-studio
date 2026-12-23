import type { BlockId } from '@rbs/plugin-api';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { BlockEditor } from './block-editor';
import { overlaps, rowArea, worldArea } from './area';
import type { Area } from './area';
import { findBox } from './find-box';
import type { StackLayout } from './layout-types';
import { limitZoom } from './workspace-view';
import type { Camera } from './workspace-view';

// How far a shown block stays from the edges of the clear part of the workspace, in screen px.
const SHOW_MARGIN = 40;

function hasRoom(area: Area): boolean {
  return area.right > area.left && area.bottom > area.top;
}

function widthOf(area: Area): number {
  return area.right - area.left;
}

function heightOf(area: Area): number {
  return area.bottom - area.top;
}

function sizeOf(area: Area): number {
  return widthOf(area) * heightOf(area);
}

// A box on the page, as px from the workspace's starting edge and its top.
function toWorkspaceArea(rect: DOMRect, workspace: HTMLElement, page: DOMRect): Area {
  const isMirrored = isRightToLeft(workspace);
  const fromLeft = distanceFromStart(page, rect.left, isMirrored);
  const fromRight = distanceFromStart(page, rect.right, isMirrored);
  return {
    left: Math.min(fromLeft, fromRight),
    right: Math.max(fromLeft, fromRight),
    top: rect.top - page.top,
    bottom: rect.bottom - page.top,
  };
}

/** Where a page element that shows sits over the workspace. Undefined while either isn't shown. */
export function areaInWorkspace(editor: BlockEditor, element: HTMLElement): Area | undefined {
  const workspace = editor.elements.workspace;
  const rect = element.getBoundingClientRect();
  if (workspace === null || rect.width === 0) return undefined;
  return toWorkspaceArea(rect, workspace, workspace.getBoundingClientRect());
}

// The page elements drawn over the blocks, like the stage card and the corner buttons, that show now.
function listCovers(workspace: HTMLElement, page: DOMRect): Area[] {
  const covers: Area[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('[data-covers-blocks]')) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || getComputedStyle(element).visibility === 'hidden') continue;
    covers.push(toWorkspaceArea(rect, workspace, page));
  }
  return covers;
}

// The four strips of an area around a cover: before it, after it, above it and below it.
function stripsAround(area: Area, cover: Area): Area[] {
  return [
    { ...area, right: Math.min(area.right, cover.left) },
    { ...area, left: Math.max(area.left, cover.right) },
    { ...area, bottom: Math.min(area.bottom, cover.top) },
    { ...area, top: Math.max(area.top, cover.bottom) },
  ].filter(hasRoom);
}

// The biggest part of the workspace that nothing covers. With no room at all, the whole workspace.
function findClearArea(whole: Area, covers: readonly Area[]): Area {
  let areas = [whole];
  for (const cover of covers) {
    areas = areas.flatMap((area) => (overlaps(area, cover) ? stripsAround(area, cover) : [area]));
  }
  let biggest = areas[0] ?? whole;
  for (const area of areas) {
    if (sizeOf(area) > sizeOf(biggest)) biggest = area;
  }
  return biggest;
}

// The block's box in the world, or undefined when it is not laid out (it was deleted, or a collapsed block hides it).
function findWorldBox(layouts: readonly StackLayout[], block: BlockId): Area | undefined {
  const found = findBox(layouts, block);
  return found === undefined ? undefined : worldArea(found.stack, found.box);
}

function onScreen(world: Area, camera: Camera): Area {
  return {
    left: world.left * camera.zoom + camera.x,
    top: world.top * camera.zoom + camera.y,
    right: world.right * camera.zoom + camera.x,
    bottom: world.bottom * camera.zoom + camera.y,
  };
}

function measureWorkspace(editor: BlockEditor): { whole: Area; covers: Area[] } | undefined {
  const workspace = editor.elements.workspace;
  if (workspace === null) return undefined;
  const page = workspace.getBoundingClientRect();
  const whole = { left: 0, top: 0, right: page.width, bottom: page.height };
  return { whole, covers: listCovers(workspace, page) };
}

/** True when the whole block shows in the workspace, clear of the stage card and the corner buttons.
 * A block that is not laid out, or a workspace not yet on the page, counts as shown: there is nothing to bring in. */
export function isBlockInView(
  editor: BlockEditor,
  layouts: readonly StackLayout[],
  block: BlockId,
): boolean {
  const world = findWorldBox(layouts, block);
  const measured = measureWorkspace(editor);
  if (world === undefined || measured === undefined) return true;
  const box = onScreen(world, editor.workspace.getState().camera);
  const { whole, covers } = measured;
  const isInside =
    box.left >= whole.left &&
    box.top >= whole.top &&
    box.right <= whole.right &&
    box.bottom <= whole.bottom;
  return isInside && !covers.some((cover) => overlaps(box, cover));
}

/** How far a block's own row reaches down past the top of a bar at the bottom of the workspace, in screen px.
 * 0 when the row is clear of the bar, beside it, or out of the view. */
export function depthUnderBar(editor: BlockEditor, block: BlockId, bar: HTMLElement): number {
  const found = findBox(editor.layoutsFor(editor.source.read()), block);
  const area = areaInWorkspace(editor, bar);
  const measured = measureWorkspace(editor);
  if (found === undefined || area === undefined || measured === undefined) return 0;
  const row = onScreen(rowArea(found.stack, found.box), editor.workspace.getState().camera);
  const barToBottom = { ...area, bottom: measured.whole.bottom };
  return overlaps(row, barToBottom) ? row.bottom - area.top : 0;
}

/** The view that shows the block in the middle of the biggest clear part of the workspace.
 * It zooms out only when the block would not fit, never past 25%. */
export function findCameraShowing(
  editor: BlockEditor,
  layouts: readonly StackLayout[],
  block: BlockId,
): Camera | undefined {
  const world = findWorldBox(layouts, block);
  const measured = measureWorkspace(editor);
  if (world === undefined || measured === undefined) return undefined;
  const clear = findClearArea(measured.whole, measured.covers);
  const roomWidth = Math.max(widthOf(clear) - 2 * SHOW_MARGIN, 1);
  const roomHeight = Math.max(heightOf(clear) - 2 * SHOW_MARGIN, 1);
  const zoom = limitZoom(
    Math.min(
      editor.workspace.getState().camera.zoom,
      roomWidth / widthOf(world),
      roomHeight / heightOf(world),
    ),
  );
  const shownWidth = widthOf(world) * zoom;
  const shownHeight = heightOf(world) * zoom;
  const left = clear.left + SHOW_MARGIN + Math.max(0, (roomWidth - shownWidth) / 2);
  const top = clear.top + SHOW_MARGIN + Math.max(0, (roomHeight - shownHeight) / 2);
  return { x: left - world.left * zoom, y: top - world.top * zoom, zoom };
}
