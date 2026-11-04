import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

/** Keeps the score's frame at least as tall as its first staff row and the room below it, so a short window scrolls itself instead of cutting the staff off (11 §6.4). `roomBelow` is in drawn pixels. */
export function useFirstRowFloor(frameRef: RefObject<HTMLDivElement | null>, roomBelow: number) {
  // After every drawing, and whenever the frame changes size, as a sideways scroll bar may come or go.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame === null) return;
    const keepFloor = () => {
      const row = frame.querySelector('.live-score-row');
      if (row === null) {
        frame.style.minHeight = '';
        return;
      }
      // The frame's border and any sideways scroll bar take room too (offsetHeight less clientHeight).
      const frameEdges = frame.offsetHeight - frame.clientHeight;
      const floor = row.getBoundingClientRect().height + roomBelow + frameEdges;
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
