import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { NOTE } from './use-note-keys';

/** A note dragged and let go: the note, what its drag changes (its `data-edit`), and how far it moved, in the score's own pixels (before zoom). */
export type NoteDrop = { note: Element; edit: string; dx: number; dy: number };

type Drag = NoteDrop & { pointerId: number; startX: number; startY: number; hasMoved: boolean };

// A smaller move is a click, which shows the block instead (11 §6.4).
const DRAG_START_PIXELS = 4;
// These drags move the note up or down while it is held.
const UP_AND_DOWN_EDITS = ['pitch', 'roll-pitch', 'drum'];

// What a drag changes: the part under the pointer says first, like the end of a piano-roll bar.
function editUnder(target: Element): string | null {
  return target.closest('[data-edit]')?.getAttribute('data-edit') ?? null;
}

// React doesn't set a note's style, so the note can follow the pointer until it is let go.
function showDrag(drag: Drag): void {
  if (!(drag.note instanceof SVGElement)) return;
  const isUpAndDown = UP_AND_DOWN_EDITS.includes(drag.edit);
  drag.note.style.transform = isUpAndDown ? `translateY(${String(drag.dy)}px)` : '';
}

// Keeps how far the note has moved; gives true just as the move becomes a real drag, not a click.
function followPointer(drag: Drag, event: PointerEvent, zoom: number): boolean {
  const [screenDx, screenDy] = [event.clientX - drag.startX, event.clientY - drag.startY];
  drag.dx = screenDx / zoom;
  drag.dy = screenDy / zoom;
  if (drag.hasMoved || Math.hypot(screenDx, screenDy) < DRAG_START_PIXELS) return false;
  drag.hasMoved = true;
  return true;
}

// A press on a note that can change starts a drag; anywhere else, nothing.
function startDrag(event: PointerEvent): Drag | null {
  if (!(event.target instanceof Element)) return null;
  const note = event.target.closest(NOTE);
  const edit = editUnder(event.target);
  if (note === null || edit === null) return null;
  const start = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
  return { note, edit, dx: 0, dy: 0, ...start, hasMoved: false };
}

function endDrag(drag: Drag): void {
  if (drag.note instanceof SVGElement) drag.note.style.transform = '';
}

/** Lets the pointer drag a note that can change: `onStart` hears when a real move starts, and `onDrop` gets it when it is let go. `zoom` is how big the score is drawn. */
export function useNoteDrag(
  onDrop: (drop: NoteDrop) => void,
  onStart: (note: Element) => void,
  zoom: number,
) {
  const drag = useRef<Drag | null>(null);
  const wasDragged = useRef(false);
  const onPointerCancel = () => {
    if (drag.current !== null) endDrag(drag.current);
    drag.current = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    wasDragged.current = false;
    // A second finger makes a pinch, which zooms and never moves a note.
    if (drag.current !== null) onPointerCancel();
    else drag.current = startDrag(event);
  };
  const onPointerMove = (event: PointerEvent) => {
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return;
    if (followPointer(current, event, zoom)) onStart(current.note);
    if (current.hasMoved) showDrag(current);
  };
  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (current === null) return;
    endDrag(current);
    wasDragged.current = current.hasMoved;
    if (current.hasMoved) onDrop(current);
  };
  // A drag ends with a click on the note, which must not show the block.
  const isClickAfterDrag = () => wasDragged.current;
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, isClickAfterDrag };
}
