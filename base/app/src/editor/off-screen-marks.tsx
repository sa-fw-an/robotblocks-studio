import type { CSSProperties } from 'react';
import { useEffect, useReducer, useSyncExternalStore } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { Icon } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { fillWords } from '../window/language-files';
import { overlaps } from './area';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { boxWords } from './palette-blocks';
import { showBlock } from './show-block';
import type { Size } from './stack-view';
import type { Camera } from './workspace-view';

// A mark is a 44 px square button, the smallest touch target, kept this far from the corners.
const MARK_SIZE = 44;
const CORNER_GAP = 40;

/** Which edge of the workspace a stack is beyond. Start and end follow the reading direction. */
type Side = 'start' | 'end' | 'up' | 'down';

/** A mark for one stack outside the view: the edge it sits on, and how far along that edge, in px. */
type OffScreenMark = { top: BlockId; words: string; side: Side; along: number };

function clamp(value: number, smallest: number, largest: number): number {
  return Math.min(Math.max(value, smallest), largest);
}

// The edge the stack is furthest beyond, so a stack off a corner points the way it is most off.
function findSide(box: Area, size: Size): Side {
  const beyond: [Side, number][] = [
    ['start', -box.right],
    ['end', box.left - size.width],
    ['up', -box.bottom],
    ['down', box.top - size.height],
  ];
  return beyond.reduce((most, next) => (next[1] > most[1] ? next : most))[0];
}

function markFor(layout: StackLayout, camera: Camera, size: Size): OffScreenMark | undefined {
  const left = layout.x * camera.zoom + camera.x;
  const top = layout.y * camera.zoom + camera.y;
  const box: Area = {
    left,
    top,
    right: left + layout.width * camera.zoom,
    bottom: top + layout.height * camera.zoom,
  };
  if (overlaps(box, { left: 0, top: 0, right: size.width, bottom: size.height })) return undefined;
  const side = findSide(box, size);
  const isOnSide = side === 'start' || side === 'end';
  const middle = isOnSide ? (box.top + box.bottom) / 2 : (box.left + box.right) / 2;
  const length = isOnSide ? size.height : size.width;
  const along = clamp(middle - MARK_SIZE / 2, CORNER_GAP, length - CORNER_GAP - MARK_SIZE);
  const topBox = layout.boxes.find((candidate) => candidate.id === layout.top);
  return { top: layout.top, words: topBox === undefined ? '' : boxWords(topBox), side, along };
}

/** A mark for each stack wholly outside the view, from the stacks' layouts. None until the workspace has a size. */
function findOffScreenMarks(
  layouts: readonly StackLayout[],
  camera: Camera,
  size: Size,
): OffScreenMark[] {
  if (size.width === 0 || size.height === 0) return [];
  return layouts.flatMap((layout) => markFor(layout, camera, size) ?? []);
}

// Inline start and end, so the marks follow a right-to-left workspace, which is drawn mirrored.
function markPlace({ side, along }: OffScreenMark): CSSProperties {
  if (side === 'start') return { insetInlineStart: 0, top: along };
  if (side === 'end') return { insetInlineEnd: 0, top: along };
  if (side === 'up') return { top: 0, insetInlineStart: along };
  return { bottom: 0, insetInlineStart: along };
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

/** Small arrows at the edges of the workspace, one for each stack outside the view. Pressing one brings that stack into view.
 * Measured each time it draws: a pan, a zoom or an edit draws it again. */
export function OffScreenMarks({ editor }: { editor: BlockEditor }) {
  const project = useSyncExternalStore(
    (listener) => editor.source.subscribe(listener),
    () => editor.source.read(),
  );
  const camera = useStore(editor.workspace, (state) => state.camera);
  useRedrawOnResize();
  const isDragging = useStore(editor.workspace, (state) => state.drag !== undefined);
  const rect = editor.elements.workspace?.getBoundingClientRect();
  if (isDragging || rect === undefined) return null;
  const marks = findOffScreenMarks(editor.layoutsFor(project), camera, rect);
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
