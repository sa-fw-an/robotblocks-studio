import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Position } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { makeGesture, movePinch, panBy, screenToWorld, startPinch, turnWheel } from './pan-zoom';
import type { Gesture } from './pan-zoom';
import { cancelPress, followPress } from './pointer-press';
import { makeBoxHandlers } from './selection-box';

/** Opens the workspace menu at a point on the page. */
export function openWorkspaceMenu(editor: BlockEditor, at: Position): void {
  editor.workspace.setState({ menu: { kind: 'workspace', at, world: screenToWorld(editor, at) } });
}

// Clicking empty space closes menus and clears the selection.
function tapEmptySpace(editor: BlockEditor): void {
  editor.workspace.setState({ menu: undefined, helpBlock: undefined, warningBlock: undefined });
  editor.view.setState({ selection: [] });
}

// One finger or the mouse pans; a second finger makes it a pinch.
function pressEmptySpace(editor: BlockEditor, gesture: Gesture, event: ReactPointerEvent): void {
  const point = { x: event.clientX, y: event.clientY };
  // A primary pointer means nothing else is down, so any other still here is one whose lift was never heard.
  if (event.isPrimary) gesture.pointers.clear();
  gesture.pointers.set(event.pointerId, point);
  if (gesture.pointers.size > 1) {
    // The first finger's press ends, so its long-press timer can't open a menu mid-pinch.
    cancelPress();
    startPinch(editor, gesture);
    return;
  }
  const tapAndHold = {
    onTap: () => {
      tapEmptySpace(editor);
    },
    onLongPress: (at: Position) => {
      openWorkspaceMenu(editor, at);
    },
  };
  // Shift-drag, or a drag in select mode, draws a selection box; any other drag pans.
  if (event.shiftKey || editor.workspace.getState().isSelecting) {
    followPress(event, makeBoxHandlers(editor, point, tapAndHold));
    return;
  }
  let last = point;
  followPress(event, {
    ...tapAndHold,
    onDragStart: () => undefined,
    onDragMove: (moved) => {
      panBy(editor, gesture, { x: moved.clientX - last.x, y: moved.clientY - last.y });
      last = { x: moved.clientX, y: moved.clientY };
    },
    onDragEnd: () => undefined,
    onDragCancel: () => undefined,
  });
}

function followPointers(editor: BlockEditor, gesture: Gesture): () => void {
  const move = (event: PointerEvent): void => {
    if (!gesture.pointers.has(event.pointerId)) return;
    gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    movePinch(editor, gesture);
  };
  const lift = (event: PointerEvent): void => {
    gesture.pointers.delete(event.pointerId);
    if (gesture.pointers.size < 2) gesture.pinch = undefined;
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  return () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', lift);
    window.removeEventListener('pointercancel', lift);
  };
}

// A block picked up in the palette list may be dragged up or down, which the list would take as a scroll.
// Only a touchmove listener that is not passive can stop that; React's own touch listeners are passive.
function keepStillWhileDragging(editor: BlockEditor): () => void {
  const stopScroll = (event: TouchEvent): void => {
    if (editor.workspace.getState().drag !== undefined) event.preventDefault();
  };
  window.addEventListener('touchmove', stopScroll, { passive: false });
  return () => {
    window.removeEventListener('touchmove', stopScroll);
  };
}

/** Pan, pinch zoom, wheel zoom and the workspace menu on empty space. Gives the handler for a press there. */
export function useWorkspaceGestures(editor: BlockEditor): (event: ReactPointerEvent) => void {
  const gesture = useRef(makeGesture());
  useEffect(() => followPointers(editor, gesture.current), [editor]);
  useEffect(() => {
    const element = editor.elements.workspace;
    if (element === null) return undefined;
    // React's own wheel listener is passive, so it could not stop the page from zooming.
    const wheel = (event: WheelEvent): void => {
      turnWheel(editor, event);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', wheel);
    };
  }, [editor]);
  useEffect(() => keepStillWhileDragging(editor), [editor]);
  return (event) => {
    if (event.button !== 0) return;
    pressEmptySpace(editor, gesture.current, event);
  };
}
