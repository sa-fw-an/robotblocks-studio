import { useEffect, useRef } from 'react';
import type { ProjectUpdate } from '../project-source';
import { clamp } from '../window/card-place';
import { areaAround, onScreen, overlaps, stackArea } from './area';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import { findStageArea, stripsAround } from './block-in-view';
import type { StackLayout } from './layout-types';
import { limitZoom } from './workspace-view';
import type { Camera } from './workspace-view';
import type { Size } from './workspace-size';

const MARGIN = 40;
const ZOOM_STEP = 0.05;
const LEAST_ZOOM = 0.25;
// Under this, the words on blocks are hard to read.
const READABLE_ZOOM = 0.65;
const LEAST_ZOOM_BELOW = 0.5;
const GAP_BESIDE_STAGE = 8;

// The stacks from their top left one, with the margin zoomed too, starting `down` px from the workspace's top.
function viewFrom(layouts: readonly StackLayout[], zoom: number, down: number): Camera {
  const left = Math.min(...layouts.map((stack) => stack.x));
  const top = Math.min(...layouts.map((stack) => stack.y));
  return { x: (MARGIN - left) * zoom, y: (MARGIN - top) * zoom + down, zoom };
}

function isUnderStage(stack: StackLayout, camera: Camera, stage: Area): boolean {
  const area = onScreen(stackArea(stack), camera);
  const right = area.right + GAP_BESIDE_STAGE;
  const bottom = area.bottom + GAP_BESIDE_STAGE;
  return overlaps({ ...area, right, bottom }, stage);
}

// The biggest view with every stack beside or under the stage window. Undefined when even the smallest is covered.
function findViewBeside(layouts: readonly StackLayout[], fullSize: number, stage: Area) {
  for (let zoom = fullSize; zoom >= LEAST_ZOOM; zoom -= ZOOM_STEP) {
    const view = viewFrom(layouts, zoom, 0);
    if (!layouts.some((stack) => isUnderStage(stack, view, stage))) return view;
  }
  return undefined;
}

// The blocks below the stage, at their left edge, running off the side instead of getting too small.
// A stage in a bottom corner leaves no room below it, so the blocks then start at the top.
function findViewBelow(
  layouts: readonly StackLayout[],
  fullSize: number,
  stage: Area,
  workspace: Size,
): Camera {
  const all = areaAround(layouts.map(stackArea));
  const widthZoom = workspace.width / (all.right - all.left + 2 * MARGIN);
  const isStageLow = stage.top > workspace.height - stage.bottom;
  const zoom = clamp(widthZoom, LEAST_ZOOM_BELOW, fullSize);
  return viewFrom(layouts, zoom, isStageLow ? 0 : stage.bottom);
}

/** The view a project opens with: full size from its first stacks. When the stage would cover a stack, the
 * stacks are made a little smaller to sit beside it or, when that is too small to read, moved below it. */
export function findOpenView(
  layouts: readonly StackLayout[],
  fullSize: number,
  stage: Area | undefined,
  workspace: Size,
): Camera {
  if (layouts.length === 0) return { x: 0, y: 0, zoom: fullSize };
  if (stage === undefined) return viewFrom(layouts, fullSize, 0);
  const beside = findViewBeside(layouts, fullSize, stage);
  if (beside !== undefined && beside.zoom >= READABLE_ZOOM) return beside;
  const below = findViewBelow(layouts, fullSize, stage, workspace);
  return beside !== undefined && beside.zoom >= below.zoom ? beside : below;
}

// The zoom at which the world area `all` just fits into one part of the workspace.
function fitZoom(all: Area, part: Area): number {
  return Math.min(
    (part.right - part.left - 2 * MARGIN) / (all.right - all.left),
    (part.bottom - part.top - 2 * MARGIN) / (all.bottom - all.top),
  );
}

function fitInto(all: Area, part: Area, fullSize: number): Camera {
  const zoom = limitZoom(Math.min(fullSize, fitZoom(all, part)));
  return {
    x: part.left + MARGIN - all.left * zoom,
    y: part.top + MARGIN - all.top * zoom,
    zoom,
  };
}

/** The view that shows every stack: over the whole workspace or, when the stage would cover one, in the part
 * around the stage where the blocks are biggest. */
export function findWholeView(
  layouts: readonly StackLayout[],
  fullSize: number,
  stage: Area | undefined,
  workspace: Size,
): Camera {
  if (layouts.length === 0) return { x: 0, y: 0, zoom: fullSize };
  const all = areaAround(layouts.map(stackArea));
  const whole = { left: 0, top: 0, right: workspace.width, bottom: workspace.height };
  const view = fitInto(all, whole, fullSize);
  if (stage === undefined || !layouts.some((stack) => isUnderStage(stack, view, stage))) {
    return view;
  }
  const [roomiest] = stripsAround(whole, stage).toSorted(
    (first, second) => fitZoom(all, second) - fitZoom(all, first),
  );
  return roomiest === undefined ? view : fitInto(all, roomiest, fullSize);
}

function showFromStart(editor: BlockEditor): void {
  const { width = 0, height = 0 } = editor.elements.workspace?.getBoundingClientRect() ?? {};
  const camera = findOpenView(
    editor.layoutsFor(editor.source.read()),
    editor.workspace.getState().blockScale,
    findStageArea(editor),
    { width, height },
  );
  editor.workspace.setState({ camera });
}

// A tool can put a whole new set of blocks in place of the old ones, as opening a lesson does.
function hasAllNewBlocks(editor: BlockEditor, update: ProjectUpdate): boolean {
  if (update.kind === 'opened') return true;
  if (update.kind !== 'changed' || update.change.source !== 'tool') return false;
  const added = new Set(update.change.added);
  const { stacks } = editor.source.read();
  return stacks.length > 0 && stacks.every((stack) => added.has(stack.top));
}

/** Shows a project from its first stacks, clear of the stage, when it opens and when the workspace first shows. */
export function useOpenView(editor: BlockEditor): void {
  // A new language makes a new editor for the same workspace, and the view then stays where it was.
  const hasShown = useRef(false);
  useEffect(() => {
    let frame = 0;
    // One frame later the window has drawn the project, so the stage is where it will stay.
    function showSoon(): void {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        showFromStart(editor);
        hasShown.current = true;
      });
    }
    if (!hasShown.current && findStageArea(editor) !== undefined) showSoon();
    const stopListening = editor.source.subscribe((update) => {
      if (hasAllNewBlocks(editor, update)) showSoon();
    });
    return () => {
      cancelAnimationFrame(frame);
      stopListening();
    };
  }, [editor]);
}
