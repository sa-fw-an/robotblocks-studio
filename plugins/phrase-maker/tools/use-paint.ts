import { useEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, RefObject } from 'react';
import type { CellPlace } from '@rbs/plugin-api';
import type { Grid } from '../grid';
import { isMarked, paintLine } from '../paint-cells';

// A finger that moves at once scrolls the grid; one that rests this long starts to paint.
const HOLD_MILLISECONDS = 300;

/** A stroke across the cells: the grid as painted so far, the last cell, and whether it marks or unmarks. */
type Stroke = { grid: Grid; last: CellPlace; shouldMark: boolean; isPainting: boolean };

type PaintSetup = {
  areaRef: RefObject<HTMLElement | null>;
  grid: Grid;
  // The grid while the stroke goes on, or undefined once it ends.
  showDraft: (grid: Grid | undefined) => void;
  onDone: (grid: Grid) => void;
  // Plays the cell, as marking it by a click does.
  hear: (grid: Grid, place: CellPlace) => void;
};

function placeOf(element: Element | null): CellPlace | undefined {
  const cell = element?.closest<HTMLElement>('[data-cell]')?.dataset.cell;
  const [row, column] = cell?.split(':').map(Number) ?? [];
  return row === undefined || column === undefined ? undefined : { row, column };
}

function isSamePlace(first: CellPlace, second: CellPlace): boolean {
  return first.row === second.row && first.column === second.column;
}

// While a finger paints, the page must not scroll. React's own touch listeners can't stop that.
function useNoScrollWhilePainting(
  areaRef: PaintSetup['areaRef'],
  stroke: RefObject<Stroke | undefined>,
): void {
  useEffect(() => {
    const area = areaRef.current;
    const keepStill = (event: TouchEvent) => {
      if (stroke.current?.isPainting === true) event.preventDefault();
    };
    area?.addEventListener('touchmove', keepStill, { passive: false });
    return () => {
      area?.removeEventListener('touchmove', keepStill);
    };
  }, [areaRef, stroke]);
}

function startStroke(grid: Grid, place: CellPlace): Stroke {
  return { grid, last: place, shouldMark: !isMarked(grid, place), isPainting: false };
}

// The stroke's own steps: it starts on a cell, paints to each cell it reaches, and ends.
function useStroke({ grid, showDraft, onDone, hear }: PaintSetup) {
  const stroke = useRef<Stroke | undefined>(undefined);
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paintTo = (place: CellPlace) => {
    const now = stroke.current;
    if (now === undefined) return;
    const painted = paintLine(now.grid, now.last, place, now.shouldMark);
    stroke.current = { ...now, grid: painted, last: place, isPainting: true };
    if (now.shouldMark) hear(painted, place);
    showDraft(painted);
  };
  const drop = () => {
    clearTimeout(hold.current);
    stroke.current = undefined;
    showDraft(undefined);
  };
  const forgetHold = () => {
    clearTimeout(hold.current);
  };
  useEffect(() => forgetHold, []);
  return {
    stroke,
    paintTo,
    drop,
    start: (place: CellPlace, isTouch: boolean) => {
      clearTimeout(hold.current);
      stroke.current = startStroke(grid, place);
      if (!isTouch) return;
      hold.current = setTimeout(() => {
        paintTo(place);
      }, HOLD_MILLISECONDS);
    },
    finish: () => {
      const now = stroke.current;
      if (now?.isPainting === true) onDone(now.grid);
      drop();
    },
  };
}

/** Painting cells: a mouse or pen drags across them, and a finger holds first. The first cell says whether the stroke marks or unmarks. Gives the handlers for the grid's area. */
export function usePaint(setup: PaintSetup) {
  const { stroke, start, paintTo, finish, drop } = useStroke(setup);
  useNoScrollWhilePainting(setup.areaRef, stroke);
  // The browser sends a click after a stroke; that one must not also press a cell.
  const isClickOfStroke = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      isClickOfStroke.current = false;
      const place = event.target instanceof Element ? placeOf(event.target) : undefined;
      if (event.button === 0 && place !== undefined) start(place, event.pointerType === 'touch');
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = stroke.current;
      if (now === undefined || (event.pointerType === 'touch' && !now.isPainting)) return;
      const place = placeOf(document.elementFromPoint(event.clientX, event.clientY));
      if (place === undefined || isSamePlace(place, now.last)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      paintTo(place);
    },
    onPointerUp: () => {
      isClickOfStroke.current = stroke.current?.isPainting === true;
      finish();
    },
    onPointerCancel: drop,
    onContextMenu: (event: MouseEvent) => {
      if (stroke.current?.isPainting === true) event.preventDefault();
    },
    onClickCapture: (event: MouseEvent) => {
      if (isClickOfStroke.current) event.stopPropagation();
      isClickOfStroke.current = false;
    },
  };
}
