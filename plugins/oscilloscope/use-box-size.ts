import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/** A box's size in CSS pixels. */
export type BoxSize = { width: number; height: number };

/** The size of the box, updated each time the window or the side panel resizes it. */
export function useBoxSize(boxRef: RefObject<HTMLElement | null>): BoxSize {
  const [size, setSize] = useState<BoxSize>({ width: 0, height: 0 });
  useEffect(() => {
    const box = boxRef.current;
    if (box === null) return;
    const watcher = new ResizeObserver(() => {
      setSize({ width: box.clientWidth, height: box.clientHeight });
    });
    watcher.observe(box);
    return () => {
      watcher.disconnect();
    };
  }, [boxRef]);
  return size;
}
