import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, RefObject } from 'react';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
// Each press zooms by a quarter, so three presses about double the size.
const ZOOM_STEP = 1.25;
// How much one pixel of a mouse wheel or trackpad zooms.
const WHEEL_ZOOM_PER_PIXEL = 0.002;

type Point = { x: number; y: number };
// Where the view was before a zoom, and the point in it that stays put.
type Anchor = { left: number; top: number; point: Point; from: number };

/** The map's zoom, 1 at its normal size, and what changes it. */
export type MapZoom = {
  level: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
};

function keepInRange(level: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level));
}

// Once the new size is laid out, the view scrolls so the same point of the map stays under the pointer.
function useScrollBack(
  scrollRef: RefObject<HTMLDivElement | null>,
  anchor: RefObject<Anchor | null>,
  level: number,
): void {
  useLayoutEffect(() => {
    const view = scrollRef.current;
    const before = anchor.current;
    if (view === null || before === null) return;
    anchor.current = null;
    const grown = level / before.from;
    view.scrollLeft = (before.left + before.point.x) * grown - before.point.x;
    view.scrollTop = (before.top + before.point.y) * grown - before.point.y;
  }, [scrollRef, anchor, level]);
}

// React listens to the wheel passively, so only a listener added here can stop the page from zooming too.
function useWheelZoom(
  scrollRef: RefObject<HTMLDivElement | null>,
  level: number,
  zoomTo: (next: number, point: Point) => void,
): void {
  useEffect(() => {
    const view = scrollRef.current;
    if (view === null) return;
    const turnWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const box = view.getBoundingClientRect();
      const point = { x: event.clientX - box.left, y: event.clientY - box.top };
      zoomTo(level * Math.exp(-event.deltaY * WHEEL_ZOOM_PER_PIXEL), point);
    };
    view.addEventListener('wheel', turnWheel, { passive: false });
    return () => {
      view.removeEventListener('wheel', turnWheel);
    };
  });
}

/** Zooms the map with its buttons, and with the wheel while Ctrl or Cmd is held, which a trackpad pinch sends too. */
export function useMapZoom(scrollRef: RefObject<HTMLDivElement | null>): MapZoom {
  const [level, setLevel] = useState(1);
  const anchor = useRef<Anchor | null>(null);
  const zoomTo = (next: number, point?: Point) => {
    const view = scrollRef.current;
    if (view === null) return;
    const middle = { x: view.clientWidth / 2, y: view.clientHeight / 2 };
    anchor.current = {
      left: view.scrollLeft,
      top: view.scrollTop,
      point: point ?? middle,
      from: level,
    };
    setLevel(keepInRange(next));
  };
  useScrollBack(scrollRef, anchor, level);
  useWheelZoom(scrollRef, level, zoomTo);
  return {
    level,
    canZoomIn: level < MAX_ZOOM,
    canZoomOut: level > MIN_ZOOM,
    zoomIn: () => {
      zoomTo(level * ZOOM_STEP);
    },
    zoomOut: () => {
      zoomTo(level / ZOOM_STEP);
    },
    reset: () => {
      zoomTo(1);
    },
  };
}

/** Moves the view when the mouse drags an empty place. A finger already scrolls it, and so do the arrow keys. */
export function useMapPan(scrollRef: RefObject<HTMLDivElement | null>) {
  const last = useRef<Point | null>(null);
  const stop = () => {
    last.current = null;
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      const isOnBox =
        event.target instanceof Element && event.target.closest('[role]') !== event.currentTarget;
      if (event.pointerType !== 'mouse' || event.button !== 0 || isOnBox) return;
      last.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const view = scrollRef.current;
      if (last.current === null || view === null) return;
      view.scrollLeft -= event.clientX - last.current.x;
      view.scrollTop -= event.clientY - last.current.y;
      last.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: stop,
    onPointerCancel: stop,
  };
}
