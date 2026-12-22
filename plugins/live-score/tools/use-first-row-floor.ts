import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

// The first staff with sounds or moves on it, with the loop brackets that may sit above it.
function firstStaffHeight(rows: Iterable<HTMLElement>): number {
  let height = 0;
  for (const row of rows) {
    height += row.getBoundingClientRect().height;
    if (row.dataset.staff !== 'loops') break;
  }
  return height;
}

/** Keeps the score's frame at least as tall as its first staff, the loop brackets over it and the room below it, so a short window scrolls itself instead of cutting the staff off. `roomBelow` is in drawn pixels. */
export function useFirstRowFloor(frameRef: RefObject<HTMLDivElement | null>, roomBelow: number) {
  // After every drawing, and whenever the frame changes size, as a sideways scroll bar may come or go.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame === null) return;
    const keepFloor = () => {
      const height = firstStaffHeight(frame.querySelectorAll<HTMLElement>('.live-score-row'));
      if (height === 0) {
        frame.style.minHeight = '';
        return;
      }
      // The frame's border and any sideways scroll bar take room too (offsetHeight less clientHeight).
      const frameEdges = frame.offsetHeight - frame.clientHeight;
      const floor = height + roomBelow + frameEdges;
      frame.style.minHeight = `${String(floor)}px`;
    };
    keepFloor();
    const observer = new ResizeObserver(keepFloor);
    observer.observe(frame);
    return () => {
      observer.disconnect();
    };
  });
}
