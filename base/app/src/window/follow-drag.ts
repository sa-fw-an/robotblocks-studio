import type { PointerEvent } from 'react';

/** Follows one pointer drag from a handle: `move` hears how far the pointer has moved, `end` hears it let go. */
export function followDrag(
  event: PointerEvent<HTMLElement>,
  move: (moveX: number, moveY: number) => void,
  end: () => void,
): void {
  // Else the browser selects the text the pointer passes over.
  event.preventDefault();
  const handle = event.currentTarget;
  const hearMove = (moved: globalThis.PointerEvent) => {
    move(moved.clientX - event.clientX, moved.clientY - event.clientY);
  };
  // Pointer capture keeps the drag going when the pointer leaves the handle; losing it ends the drag.
  const hearEnd = () => {
    handle.removeEventListener('pointermove', hearMove);
    handle.removeEventListener('lostpointercapture', hearEnd);
    end();
  };
  handle.addEventListener('pointermove', hearMove);
  handle.addEventListener('lostpointercapture', hearEnd);
  handle.setPointerCapture(event.pointerId);
}
