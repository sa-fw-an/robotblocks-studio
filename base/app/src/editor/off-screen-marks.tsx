import type { CSSProperties } from 'react';
import { useEffect, useReducer } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { Icon } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { fillWords } from '../window/language-files';
import { overlaps } from './area';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import { areaInWorkspace } from './block-in-view';
import type { StackLayout } from './layout-types';
import { boxWords } from './palette-blocks';
import { showBlock } from './show-block';
import type { Size } from './stack-view';
import type { Camera } from './workspace-view';
import { useProject } from '../window/use-project';

// A mark is a 44 px square button, the smallest touch target, kept this far from the corners.
const MARK_SIZE = 44;
const CORNER_GAP = 40;

/** Which edge of the workspace a stack is beyond. Start and end follow the reading direction. */
type Side = 'start' | 'end' | 'up' | 'down';

/** A mark for a stack outside the view: the edge it sits on, how far along that edge and how far beyond it, in px. */
type OffScreenMark = { top: BlockId; words: string; side: Side; along: number; beyond: number };

function clamp(value: number, smallest: number, largest: number): number {
  return Math.min(Math.max(value, smallest), largest);
}

// The edge the stack is furthest beyond, so a stack off a corner points the way it is most off, and how far.
function findSide(box: Area, size: Size): [Side, number] {
  const beyond: [Side, number][] = [
    ['start', -box.right],
    ['end', box.left - size.width],
    ['up', -box.bottom],
    ['down', box.top - size.height],
  ];
  return beyond.reduce((most, next) => (next[1] > most[1] ? next : most));
}

// The workspace's size, and where along its bottom edge the workspace buttons start.
type Edges = Size & { bottomEnd: number };

function markFor(layout: StackLayout, camera: Camera, size: Edges): OffScreenMark | undefined {
  const left = layout.x * camera.zoom + camera.x;
  const top = layout.y * camera.zoom + camera.y;
  const box: Area = {
    left,
    top,
    right: left + layout.width * camera.zoom,
    bottom: top + layout.height * camera.zoom,
  };
  if (overlaps(box, { left: 0, top: 0, right: size.width, bottom: size.height })) return undefined;
  const [side, beyond] = findSide(box, size);
  const isOnSide = side === 'start' || side === 'end';
  const middle = isOnSide ? (box.top + box.bottom) / 2 : (box.left + box.right) / 2;
  const length = isOnSide ? size.height : side === 'down' ? size.bottomEnd : size.width;
  const along = clamp(middle - MARK_SIZE / 2, CORNER_GAP, length - CORNER_GAP - MARK_SIZE);
  const topBox = layout.boxes.find((candidate) => candidate.id === layout.top);
  const words = topBox === undefined ? '' : boxWords(topBox);
  return { top: layout.top, words, side, along, beyond };
}

// Marks that would overlap become one, for the nearest stack; once that one shows, the next gets its own mark.
function mergeNeighbours(marks: OffScreenMark[]): OffScreenMark[] {
  const kept: OffScreenMark[] = [];
  for (const mark of marks.toSorted((first, second) => first.beyond - second.beyond)) {
    const isCovered = kept.some(
      (other) => other.side === mark.side && Math.abs(other.along - mark.along) < MARK_SIZE,
    );
    if (!isCovered) kept.push(mark);
  }
  return kept;
}

/** A mark for each stack wholly outside the view, neighbours merged. None until the workspace has a size. */
function findOffScreenMarks(
  layouts: readonly StackLayout[],
  camera: Camera,
  size: Edges,
): OffScreenMark[] {
  if (size.width === 0 || size.height === 0) return [];
  return mergeNeighbours(layouts.flatMap((layout) => markFor(layout, camera, size) ?? []));
}

// Inline start and end, so the marks follow a right-to-left workspace, which is drawn mirrored.
function markPlace({ side, along }: OffScreenMark): CSSProperties {
  if (side === 'start') return { insetInlineStart: 0, top: along };
  if (side === 'end') return { insetInlineEnd: 0, top: along };
  if (side === 'up') return { top: 0, insetInlineStart: along };
  return { bottom: 0, insetInlineStart: along };
}

// Marks along the bottom stop before the workspace buttons, which would hide them.
function findBottomEnd(editor: BlockEditor, width: number): number {
  const buttons = document.querySelector<HTMLElement>('.rbs-workspace-buttons');
  const area = buttons === null ? undefined : areaInWorkspace(editor, buttons);
  return area === undefined ? width : area.left + CORNER_GAP;
}

// The workspace is on the page only after the first draw, and the marks follow its size.
function useRedrawOnResize(): void {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    redraw();
    window.addEventListener('resize', redraw);
    return () => {
      window.removeEventListener('resize', redraw);
    };
  }, []);
}

/** Small arrow buttons at the edges of the workspace, for the stacks outside the view. Pressing one brings its stack into view.
 * Measured each time it draws: a pan, a zoom or an edit draws it again. */
export function OffScreenMarks({ editor }: { editor: BlockEditor }) {
  const project = useProject(editor.source);
  const camera = useStore(editor.workspace, (state) => state.camera);
  useRedrawOnResize();
  const isOff = useStore(
    editor.workspace,
    (state) => state.drag !== undefined || state.isHidingBlocks,
  );
  const rect = editor.elements.workspace?.getBoundingClientRect();
  if (isOff || rect === undefined) return null;
  const { width, height } = rect;
  const edges = { width, height, bottomEnd: findBottomEnd(editor, width) };
  const marks = findOffScreenMarks(editor.layoutsFor(project), camera, edges);
  return marks.map((mark) => (
    <button
      key={mark.top}
      type="button"
      className="rbs-off-screen-mark"
      // Out of the Tab order: the keyboard goes between stacks with Ctrl or Cmd and the up and down arrows.
      tabIndex={-1}
      data-side={mark.side}
      aria-label={fillWords(editor.findText('editor.showStack'), { stack: mark.words })}
      style={markPlace(mark)}
      onClick={() => {
        showBlock(editor, mark.top);
      }}
    >
      <Icon name="next" />
    </button>
  ));
}
