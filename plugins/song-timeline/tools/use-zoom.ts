import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Span } from '../layout';
import { readableZoom, WIDEST_SECOND, zoomBy, zoomToFit } from '../zoom';

// Free room after the song's last box, in pixels, for the place marker behind it.
const ROOM_AFTER_END = 16;

/** How wide a second is drawn, and the ways to change it. */
export type Zoom = {
  pixelsPerSecond: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
};

function useWidth(scroller: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    const measure = () => {
      setWidth(element.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [scroller]);
  return width;
}

/** The timeline's zoom, kept while the tool is open. A press of + or − keeps the chosen box where it is, or the middle of the view without one. */
export function useZoom(
  scroller: RefObject<HTMLElement | null>,
  end: number,
  spans: readonly (readonly Span[])[],
  chosen: Span | undefined,
): Zoom {
  const width = useWidth(scroller);
  const [picked, setPicked] = useState<number>();
  const fit = zoomToFit(Math.max(0, width - ROOM_AFTER_END), end);
  // Read once, as the tool opens, so an edit never makes the boxes jump to another size.
  const [readable] = useState(() => readableZoom(spans.flat().map(({ seconds }) => seconds)));
  const pixelsPerSecond = Math.max(picked ?? readable, fit);
  const lastZoom = useRef(pixelsPerSecond);
  useEffect(() => {
    const element = scroller.current;
    const from = lastZoom.current;
    lastZoom.current = pixelsPerSecond;
    if (element === null || from === pixelsPerSecond) return;
    const { scrollLeft, clientWidth } = element;
    const middle = scrollLeft === 0 ? 0 : (scrollLeft + clientWidth / 2) / from;
    const kept = chosen === undefined ? middle : chosen.at + chosen.seconds / 2;
    element.scrollLeft = scrollLeft + kept * (pixelsPerSecond - from);
  }, [scroller, pixelsPerSecond, chosen]);
  return {
    pixelsPerSecond,
    canZoomIn: pixelsPerSecond < WIDEST_SECOND,
    canZoomOut: pixelsPerSecond > fit,
    zoomIn: () => {
      setPicked(zoomBy(pixelsPerSecond, 1, fit));
    },
    zoomOut: () => {
      setPicked(zoomBy(pixelsPerSecond, -1, fit));
    },
  };
}
