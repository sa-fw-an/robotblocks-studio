import { useEffect } from 'react';
import type { RefObject } from 'react';

// Shows only whole rows: lets the area take all the room it can, then trims it to the last row that fits.
function fitWholeRows(area: HTMLElement): void {
  const row = area.querySelector('tr');
  if (row === null) return;
  area.style.maxHeight = '';
  const scrollbar = area.offsetHeight - area.clientHeight;
  const rowsStart =
    row.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop;
  const rowsThatFit = Math.floor((area.clientHeight - rowsStart) / row.offsetHeight);
  const wholeRows = rowsStart + Math.max(1, rowsThatFit) * row.offsetHeight;
  if (wholeRows < area.scrollHeight) area.style.maxHeight = `${String(wholeRows + scrollbar)}px`;
}

/** Keeps a scrolling grid from showing half a row at its bottom edge, as the window and the grid change size. */
export function useWholeRows(areaRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const area = areaRef.current;
    if (area === null) return;
    // The tool's box changes with the window, the table as rows come and go, the footer with the lyrics.
    const watched = [
      area.parentElement?.parentElement,
      area.firstElementChild,
      area.nextElementSibling,
    ];
    const observer = new ResizeObserver(() => {
      fitWholeRows(area);
    });
    for (const element of watched) if (element) observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [areaRef]);
}
