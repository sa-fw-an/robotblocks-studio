import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { NOTE } from './use-note-keys';

/** A note dragged and let go: the note, what its drag changes (its `data-edit`), and how far it moved, in pixels. */
export type NoteDrop = { note: Element; edit: string; dx: number; dy: number };

type Drag = NoteDrop & { startX: number; startY: number; hasMoved: boolean };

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

function endDrag(drag: Drag): void {
  if (drag.note instanceof SVGElement) drag.note.style.transform = '';
}

/** Lets the pointer drag a note that can change: `onStart` hears when a real move starts, and `onDrop` gets it when it is let go. */
export function useNoteDrag(onDrop: (drop: NoteDrop) => void, onStart: (note: Element) => void) {
  const drag = useRef<Drag | null>(null);
  const wasDragged = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    wasDragged.current = false;
    if (!(event.target instanceof Element)) return;
    const note = event.target.closest(NOTE);
    const edit = editUnder(event.target);
    if (note === null || edit === null) return;
    const start = { startX: event.clientX, startY: event.clientY };
    drag.current = { note, edit, dx: 0, dy: 0, ...start, hasMoved: false };
  };
  const onPointerMove = (event: PointerEvent) => {
    const current = drag.current;
    if (current === null) return;
    current.dx = event.clientX - current.startX;
    current.dy = event.clientY - current.startY;
    if (!current.hasMoved && Math.hypot(current.dx, current.dy) >= DRAG_START_PIXELS) {
      current.hasMoved = true;
      onStart(current.note);
    }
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
  const onPointerCancel = () => {
    if (drag.current !== null) endDrag(drag.current);
    drag.current = null;
  };
  // A drag ends with a click on the note, which must not show the block.
  const isClickAfterDrag = () => wasDragged.current;
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, isClickAfterDrag };
}
