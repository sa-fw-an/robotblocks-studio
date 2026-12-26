import { useEffect, useLayoutEffect } from 'react';
import type { RefObject } from 'react';

const SHRINK_STEP = 0.9;
const SMALLEST_SHRINK = 0.3;

function shrinkToFit(area: HTMLElement): void {
  const lines = [...area.querySelectorAll('.sing-along-line')];
  const isTooBig = () => lines.some((line) => line.scrollHeight > line.clientHeight + 1);
  let shrink = 1;
  area.style.setProperty('--shrink', '1');
  while (shrink > SMALLEST_SHRINK && isTooBig()) {
    shrink *= SHRINK_STEP;
    area.style.setProperty('--shrink', String(shrink));
  }
}

/** Makes the words smaller while a line is taller than its row, like one very long word. sing-along.css picks the usual size, from the widest line. */
export function useShrinkToFit(areaRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (areaRef.current !== null) shrinkToFit(areaRef.current);
  });
  useEffect(() => {
    const area = areaRef.current;
    if (area === null) return;
    const watch = new ResizeObserver(() => {
      shrinkToFit(area);
    });
    watch.observe(area);
    return () => {
      watch.disconnect();
    };
  }, [areaRef]);
}
