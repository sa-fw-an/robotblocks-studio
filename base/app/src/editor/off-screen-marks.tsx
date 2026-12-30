import type { CSSProperties } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { Icon } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { clamp } from '../window/card-place';
import { fillWords } from '../window/language-files';
import { onScreen, overlaps, stackArea } from './area';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import { areaInWorkspace } from './block-in-view';
import type { StackLayout } from './layout-types';
import { boxWords } from './palette-blocks';
import { showBlock } from './show-block';
import { useStageArea } from './stage-area';
import { useWorkspaceSize } from './workspace-size';
import type { Size } from './workspace-size';
import type { Camera } from './workspace-view';
import { useProject } from '../window/use-project';

// A mark is a 44 px square button, the smallest touch target, kept this far from the corners.
const MARK_SIZE = 44;
const CORNER_GAP = 40;

/** Which edge of the workspace a stack is beyond. Start and end follow the reading direction. */
type Side = 'start' | 'end' | 'up' | 'down';

/** A mark for a stack outside the view: the edge it sits on, how far along that edge, how far in from it, and how far beyond it the stack is, in px. */
type OffScreenMark = {
  top: BlockId;
  words: string;
  side: Side;
  along: number;
  inset: number;
  beyond: number;
};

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

// The workspace's size, where along its bottom edge the workspace buttons start, and the stage window over it.
type Edges = Size & { bottomEnd: number; stage: Area | undefined };

function isHiddenByStage(box: Area, stage: Area | undefined): boolean {
  if (stage === undefined) return false;
  const isAcross = box.left >= stage.left && box.right <= stage.right;
  return isAcross && box.top >= stage.top && box.bottom <= stage.bottom;
}

// How far in from an edge the stage window reaches, when it would cover a mark on that edge.
function stageDepth(side: Side, stage: Area, size: Size): number {
  const gap = {
    start: stage.left,
    end: size.width - stage.right,
    up: stage.top,
    down: size.height - stage.bottom,
  }[side];
  const thickness =
    side === 'start' || side === 'end' ? stage.right - stage.left : stage.bottom - stage.top;
  return gap < MARK_SIZE ? gap + thickness : 0;
}

// Moves a mark along its edge to the nearer end of the stage window over it, or in from the edge past a stage
// that covers the whole edge.
function placeClearOfStage(
  side: Side,
  along: number,
  last: number,
  size: Edges,
): Pick<OffScreenMark, 'along' | 'inset'> {
  const { stage } = size;
  const depth = stage === undefined ? 0 : stageDepth(side, stage, size);
  if (stage === undefined || depth === 0) return { along, inset: 0 };
  const isOnSide = side === 'start' || side === 'end';
  const before = (isOnSide ? stage.top : stage.left) - MARK_SIZE;
  const after = isOnSide ? stage.bottom : stage.right;
  if (along <= before || along >= after) return { along, inset: 0 };
  const free = [before, after].filter((place) => place >= CORNER_GAP && place <= last);
  const [nearest] = free.toSorted((one, two) => Math.abs(one - along) - Math.abs(two - along));
  return nearest === undefined ? { along, inset: depth } : { along: nearest, inset: 0 };
}

function markFor(layout: StackLayout, camera: Camera, size: Edges): OffScreenMark | undefined {
  const box = onScreen(stackArea(layout), camera);
  const isInWorkspace = overlaps(box, { left: 0, top: 0, right: size.width, bottom: size.height });
  if (isInWorkspace && !isHiddenByStage(box, size.stage)) return undefined;
  const [side, beyond] = findSide(box, size);
  const isOnSide = side === 'start' || side === 'end';
  const middle = isOnSide ? (box.top + box.bottom) / 2 : (box.left + box.right) / 2;
  const length = isOnSide ? size.height : side === 'down' ? size.bottomEnd : size.width;
  const last = Math.max(0, length - CORNER_GAP - MARK_SIZE);
  // With little room before the workspace buttons, a mark goes nearer the corner instead of under them.
  const along = clamp(middle - MARK_SIZE / 2, Math.min(CORNER_GAP, last), last);
  const place = placeClearOfStage(side, along, last, size);
  const topBox = layout.boxes.find((candidate) => candidate.id === layout.top);
  const words = topBox === undefined ? '' : boxWords(topBox);
  return { top: layout.top, words, side, beyond, ...place };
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

/** A mark for each stack wholly outside the view or behind the stage, neighbours merged. None until the workspace has a size. */
function findOffScreenMarks(
  layouts: readonly StackLayout[],
  camera: Camera,
  size: Edges,
): OffScreenMark[] {
  if (size.width === 0 || size.height === 0) return [];
  return mergeNeighbours(layouts.flatMap((layout) => markFor(layout, camera, size) ?? []));
}

// Inline start and end, so the marks follow a right-to-left workspace, which is drawn mirrored.
function markPlace({ side, along, inset }: OffScreenMark): CSSProperties {
  if (side === 'start') return { insetInlineStart: inset, top: along };
  if (side === 'end') return { insetInlineEnd: inset, top: along };
  if (side === 'up') return { top: inset, insetInlineStart: along };
  return { bottom: inset, insetInlineStart: along };
}

// Marks along the bottom stop before the workspace buttons, which would hide them.
function findBottomEnd(editor: BlockEditor, width: number): number {
  const buttons = document.querySelector<HTMLElement>('.rbs-workspace-buttons');
  const area = buttons === null ? undefined : areaInWorkspace(editor, buttons);
  return area === undefined ? width : area.left + CORNER_GAP;
}

/** Small arrow buttons at the edges of the workspace, for the stacks outside the view or behind the stage. Pressing one brings its stack into view.
 * Measured each time it draws: a pan, a zoom or an edit draws it again. */
export function OffScreenMarks({ editor }: { editor: BlockEditor }) {
  const project = useProject(editor.source);
  const camera = useStore(editor.workspace, (state) => state.camera);
  // Read so the marks are measured again when the workspace changes size.
  useWorkspaceSize(editor);
  const isOff = useStore(
    editor.workspace,
    (state) => state.drag !== undefined || state.isHidingBlocks,
  );
  const stage = useStageArea(editor);
  const rect = editor.elements.workspace?.getBoundingClientRect();
  if (isOff || rect === undefined) return null;
  const { width, height } = rect;
  const edges = { width, height, bottomEnd: findBottomEnd(editor, width), stage };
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
