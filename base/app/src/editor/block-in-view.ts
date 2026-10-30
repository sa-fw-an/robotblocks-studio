import type { BlockId } from '@rbs/plugin-api';
import { distanceFromStart, isRightToLeft } from '../reading-direction';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { limitZoom } from './workspace-view';
import type { Camera } from './workspace-view';

// A box in workspace px, measured from the workspace's starting edge and its top (08 §4.3).
type Area = { left: number; top: number; right: number; bottom: number };

// How far a shown block stays from the edges of the clear part of the workspace, in screen px.
const SHOW_MARGIN = 40;

function hasRoom(area: Area): boolean {
  return area.right > area.left && area.bottom > area.top;
}

function overlaps(first: Area, second: Area): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

function widthOf(area: Area): number {
  return area.right - area.left;
}

function heightOf(area: Area): number {
  return area.bottom - area.top;
}

// The page elements drawn over the blocks, like the stage card and the corner buttons, that show now (08 §12).
function listCovers(workspace: HTMLElement, page: DOMRect): Area[] {
  const isMirrored = isRightToLeft(workspace);
  const covers: Area[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('[data-covers-blocks]')) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || getComputedStyle(element).visibility === 'hidden') continue;
    const fromLeft = distanceFromStart(page, rect.left, isMirrored);
    const fromRight = distanceFromStart(page, rect.right, isMirrored);
    covers.push({
      left: Math.min(fromLeft, fromRight),
      right: Math.max(fromLeft, fromRight),
      top: rect.top - page.top,
      bottom: rect.bottom - page.top,
    });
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
  let biggest: Area | undefined;
  for (const area of areas) {
    if (
      biggest === undefined ||
      widthOf(area) * heightOf(area) > widthOf(biggest) * heightOf(biggest)
    ) {
      biggest = area;
    }
  }
  return biggest ?? whole;
}

// The block's box in the world, or undefined when it is not laid out (it was deleted, or a collapsed block hides it).
function findWorldBox(layouts: readonly StackLayout[], block: BlockId): Area | undefined {
  for (const stack of layouts) {
    const box = stack.boxes.find((candidate) => candidate.id === block);
    if (box === undefined) continue;
    const left = stack.x + box.x;
    const top = stack.y + box.y;
    return { left, top, right: left + box.width, bottom: top + box.height };
  }
  return undefined;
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

/** True when the whole block shows in the workspace, clear of the stage card and the corner buttons (08 §12).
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

/** The view that shows the block in the middle of the biggest clear part of the workspace.
 * It zooms out only when the block would not fit, never past 25% (08 §7, §12). */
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
