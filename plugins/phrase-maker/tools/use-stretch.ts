import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { Grid } from '../grid';
import { CELL_SPACE_PX, columnWidth } from './grid-columns';

// Column widths are rounded when drawn; a pixel to spare keeps the grid from scrolling sideways.
const ROUNDING_PX = 1;

// How much wider than their own length the note columns can be, so the grid fills the area's width.
function stretchToFill(area: HTMLElement, grid: Grid): number {
  const nameWidth = area.querySelector('th')?.getBoundingClientRect().width ?? 0;
  const notesWidth = grid.columns.reduce((sum, column) => sum + columnWidth(column), 0);
  const spaces = grid.columns.length * CELL_SPACE_PX;
  const room = area.clientWidth - nameWidth - spaces - ROUNDING_PX;
  return notesWidth === 0 ? 1 : Math.max(1, room / notesWidth);
}

/** How much to widen the note columns so the grid fills its area: 1 when the notes already take all the room. */
export function useStretch(areaRef: RefObject<HTMLElement | null>, grid: Grid): number {
  const [stretch, setStretch] = useState(1);
  useEffect(() => {
    const area = areaRef.current;
    if (area === null) return;
    const measure = () => {
      setStretch(stretchToFill(area, grid));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [areaRef, grid]);
  return stretch;
}
