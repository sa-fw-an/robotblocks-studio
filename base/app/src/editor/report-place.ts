import { useEffect } from 'react';
import type { BlockId, Position, WorkspacePlace } from '@rbs/plugin-api';
import { worldArea } from './area';
import type { BlockEditor } from './block-editor';
import { clientPoint, isOver } from './drag-control';
import { findBox } from './find-box';
import { screenToWorld } from './pan-zoom';
import { listSelectedTops } from './selection';

// This app's own pointer: where it was last, and whether it is over the workspace now.
type OwnPointer = {
  // Where a mouse or pen is on the page. The place under it changes when the view pans or zooms.
  onPage: Position | undefined;
  inWorld: Position | undefined;
  isOver: boolean;
};

// Where a drawn block's corner is. Undefined for one a collapsed block hides.
function findCorner(editor: BlockEditor, block: BlockId): Position | undefined {
  const found = findBox(editor.layoutsFor(editor.source.read()), block);
  if (found === undefined) return undefined;
  const { left, top } = worldArea(found.stack, found.box);
  return { x: left, y: top };
}

function findPlace(editor: BlockEditor, pointer: OwnPointer): WorkspacePlace | null {
  const blocks = listSelectedTops(editor.source.read(), editor.view.getState().selection);
  const [first] = blocks;
  if (first === undefined && !pointer.isOver) return null;
  // With only the keyboard there is no pointer, so the place is the selected block's.
  const at = pointer.inWorld ?? (first === undefined ? undefined : findCorner(editor, first));
  return at === undefined ? null : { x: Math.round(at.x), y: Math.round(at.y), blocks };
}

function isOverWorkspace(editor: BlockEditor, event: PointerEvent): boolean {
  const { workspace } = editor.elements;
  // A lifted block is drawn above the workspace, right under the pointer.
  if (editor.workspace.getState().drag !== undefined) return isOver(workspace, clientPoint(event));
  return event.target instanceof Node && workspace?.contains(event.target) === true;
}

function movePointer(editor: BlockEditor, pointer: OwnPointer, event: PointerEvent): void {
  const isTouch = event.pointerType === 'touch';
  // A touch counts only where it went down: after that it pans, or drags a block.
  if (isTouch && event.type !== 'pointerdown') return;
  const isOverNow = isOverWorkspace(editor, event);
  if (!isOverNow && (isTouch || !pointer.isOver)) return;
  pointer.isOver = isOverNow;
  if (isOverNow) {
    const at = clientPoint(event);
    pointer.onPage = isTouch ? undefined : at;
    pointer.inWorld = screenToWorld(editor, at);
  }
  editor.people.reportPlace(findPlace(editor, pointer));
}

function followOwnPlace(editor: BlockEditor): () => void {
  const pointer: OwnPointer = { onPage: undefined, inWorld: undefined, isOver: false };
  const { people } = editor;
  const report = () => {
    if (people.isWatched()) people.reportPlace(findPlace(editor, pointer));
  };
  const move = (event: PointerEvent) => {
    if (people.isWatched()) movePointer(editor, pointer, event);
  };
  const leavePage = () => {
    if (pointer.onPage === undefined) return;
    pointer.isOver = false;
    report();
  };
  const stopSelection = editor.view.subscribe((now, before) => {
    if (now.selection !== before.selection) report();
  });
  const stopCamera = editor.workspace.subscribe((now, before) => {
    if (now.camera === before.camera || pointer.onPage === undefined || !pointer.isOver) return;
    pointer.inWorld = screenToWorld(editor, pointer.onPage);
    report();
  });
  // Heard on the way down, since a block stops its own press from going further.
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerdown', move, true);
  document.documentElement.addEventListener('pointerleave', leavePage);
  return () => {
    stopSelection();
    stopCamera();
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerdown', move, true);
    document.documentElement.removeEventListener('pointerleave', leavePage);
  };
}

/** Reports this app's own place in the workspace while a plugin watches it, for the people editing together. */
export function useReportPlace(editor: BlockEditor): void {
  useEffect(() => followOwnPlace(editor), [editor]);
}
